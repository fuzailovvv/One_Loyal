from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Request
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import get_db
from app.modules.audit.context import audit_context_from_request
from app.modules.audit.service import audit_log_service
from app.modules.claims.schemas import (
    PortalRewardClaimCreateRequest,
    RewardClaimResponse,
)
from app.modules.claims.service import reward_claim_service
from app.modules.companies.models import Company
from app.modules.companies.schemas import CompanyResponse
from app.modules.customers.models import Customer
from app.modules.customers.schemas import CustomerResponse
from app.modules.portal.dependencies import get_portal_context
from app.modules.portal.schemas import (
    MagicLinkCreateResponse,
    PortalCampaignResponse,
    PortalGiftTierResponse,
    PortalMeResponse,
    PortalPhoneRequest,
    PortalProgressResponse,
    PortalPurchaseHistoryItem,
    PortalSessionRequest,
    PortalSessionResponse,
)
from app.modules.portal.service import PortalContext, portal_service

router = APIRouter(prefix="/portal", tags=["portal"])


@router.post("/session", response_model=PortalSessionResponse)
async def create_portal_session(
    data: PortalSessionRequest,
    session: Annotated[AsyncSession, Depends(get_db)],
) -> PortalSessionResponse:
    portal_access_token, expires_in, customer, company = (
        await portal_service.create_portal_session(
            session,
            raw_token=data.token,
        )
    )
    return PortalSessionResponse(
        portal_access_token=portal_access_token,
        expires_in=expires_in,
        customer=CustomerResponse.model_validate(customer),
        company=CompanyResponse.model_validate(company),
    )


@router.get("/me", response_model=PortalMeResponse)
async def get_portal_me(
    context: Annotated[PortalContext, Depends(get_portal_context)],
) -> PortalMeResponse:
    return PortalMeResponse(
        customer=CustomerResponse.model_validate(context.customer),
        company=CompanyResponse.model_validate(context.company),
    )


@router.get("/campaigns", response_model=list[PortalCampaignResponse])
async def list_portal_campaigns(
    context: Annotated[PortalContext, Depends(get_portal_context)],
    session: Annotated[AsyncSession, Depends(get_db)],
) -> list[PortalCampaignResponse]:
    campaigns = await portal_service.list_portal_campaigns(session, context=context)
    return [PortalCampaignResponse.model_validate(campaign) for campaign in campaigns]


@router.get("/campaigns/{campaign_id}/progress", response_model=PortalProgressResponse)
async def get_portal_campaign_progress(
    campaign_id: UUID,
    context: Annotated[PortalContext, Depends(get_portal_context)],
    session: Annotated[AsyncSession, Depends(get_db)],
) -> PortalProgressResponse:
    campaign = await portal_service.get_portal_campaign(
        session,
        context=context,
        campaign_id=campaign_id,
    )
    gift_tiers = await portal_service.list_campaign_tiers(
        session,
        context=context,
        campaign_id=campaign.id,
    )
    progress = await portal_service.get_progress_snapshot(
        session,
        context=context,
        campaign=campaign,
        gift_tiers=gift_tiers,
    )

    # Annotate each tier with reached/current/next/claimable status
    total = progress.total_amount_minor
    current_tier_id = progress.current_tier_id
    next_tier_id = progress.next_tier_id

    # Check if customer has an active claim for this campaign
    from app.modules.claims.models import ACTIVE_REWARD_CLAIM_STATUSES, RewardClaim

    active_claim_result = await session.execute(
        select(RewardClaim.gift_tier_id).where(
            RewardClaim.company_id == context.company_id,
            RewardClaim.campaign_id == campaign.id,
            RewardClaim.customer_id == context.customer_id,
            RewardClaim.status.in_(ACTIVE_REWARD_CLAIM_STATUSES),
            RewardClaim.deleted_at.is_(None),
        )
    )
    active_claim_tier_id = active_claim_result.scalar_one_or_none()
    has_active_claim = active_claim_tier_id is not None

    annotated_tiers = []
    reached_tiers = []
    current_gift = None
    next_gift = None

    for tier in gift_tiers:
        is_reached = total >= tier.required_amount_minor
        is_current = tier.id == current_tier_id
        is_next = tier.id == next_tier_id
        is_claimable = is_reached and not has_active_claim and campaign.allow_claims

        tier_response = PortalGiftTierResponse(
            id=tier.id,
            campaign_id=tier.campaign_id,
            title=tier.title,
            description=tier.description,
            required_amount_minor=tier.required_amount_minor,
            currency=tier.currency,
            image_url=tier.image_url,
            stock_tracking_mode=tier.stock_tracking_mode,
            stock_quantity=tier.stock_quantity,
            sort_order=tier.sort_order,
            is_active=tier.is_active,
            is_reached=is_reached,
            is_current=is_current,
            is_next=is_next,
            is_claimable=is_claimable,
        )
        annotated_tiers.append(tier_response)
        if is_reached:
            reached_tiers.append(tier_response)
        if is_current:
            current_gift = tier_response
        if is_next:
            next_gift = tier_response

    return PortalProgressResponse(
        campaign=PortalCampaignResponse.model_validate(campaign),
        customer=CustomerResponse.model_validate(context.customer),
        progress=progress,
        gift_tiers=annotated_tiers,
        reached_tiers=reached_tiers,
        current_gift=current_gift,
        next_gift=next_gift,
    )


@router.get(
    "/campaigns/{campaign_id}/purchase-history",
    response_model=list[PortalPurchaseHistoryItem],
)
async def list_portal_purchase_history(
    campaign_id: UUID,
    context: Annotated[PortalContext, Depends(get_portal_context)],
    session: Annotated[AsyncSession, Depends(get_db)],
) -> list[PortalPurchaseHistoryItem]:
    campaign = await portal_service.get_portal_campaign(
        session,
        context=context,
        campaign_id=campaign_id,
    )
    sale_records = await portal_service.list_purchase_history(
        session,
        context=context,
        campaign=campaign,
    )
    return [
        PortalPurchaseHistoryItem.model_validate(sale_record)
        for sale_record in sale_records
    ]


@router.post(
    "/campaigns/{campaign_id}/claims",
    response_model=RewardClaimResponse,
    status_code=201,
)
async def create_portal_reward_claim(
    campaign_id: UUID,
    data: PortalRewardClaimCreateRequest,
    context: Annotated[PortalContext, Depends(get_portal_context)],
    session: Annotated[AsyncSession, Depends(get_db)],
    request: Request,
) -> RewardClaimResponse:
    event_context = audit_context_from_request(
        request,
        actor_customer_id=context.customer_id,
        actor_type="customer",
    )
    claim = await reward_claim_service.create_claim(
        session,
        company_id=context.company_id,
        campaign_id=campaign_id,
        customer_id=context.customer_id,
        data=data,
        event_context=event_context,
    )
    await audit_log_service.record(
        session,
        company_id=context.company_id,
        action="reward_claim.created",
        entity_type="reward_claim",
        entity_id=claim.id,
        context=event_context,
        after_json={
            "status": claim.status,
            "campaign_id": str(claim.campaign_id),
            "customer_id": str(claim.customer_id),
            "gift_tier_id": str(claim.gift_tier_id),
        },
    )
    await session.commit()
    return RewardClaimResponse.model_validate(claim)


@router.get("/claims", response_model=list[RewardClaimResponse])
async def list_portal_reward_claims(
    context: Annotated[PortalContext, Depends(get_portal_context)],
    session: Annotated[AsyncSession, Depends(get_db)],
) -> list[RewardClaimResponse]:
    claims = await reward_claim_service.list_portal_claims(
        session,
        company_id=context.company_id,
        customer_id=context.customer_id,
    )
    return [RewardClaimResponse.model_validate(claim) for claim in claims]


@router.post(
    "/request-by-phone",
    response_model=MagicLinkCreateResponse,
    status_code=201,
)
async def request_portal_by_phone(
    data: PortalPhoneRequest,
    session: Annotated[AsyncSession, Depends(get_db)],
) -> MagicLinkCreateResponse:
    # Find company by slug
    if not data.company_slug:
        raise Exception("company_slug is required")
    result = await session.execute(
        select(Company).where(Company.slug == data.company_slug)
    )
    company = result.scalar_one_or_none()
    if company is None:
        raise Exception("Company not found")

    # Find customer by phone
    result = await session.execute(
        select(Customer).where(
            Customer.company_id == company.id,
            Customer.phone == data.phone,
        )
    )
    customer = result.scalar_one_or_none()
    if customer is None:
        raise Exception("Customer not found")

    # Create a magic link for the customer (created_by_user_id is None for self-service)
    magic_link = await portal_service.create_magic_link(
        session,
        company_id=company.id,
        customer_id=customer.id,
        created_by_user_id=None,
    )
    await session.commit()
    return magic_link


@router.get("/claims/{claim_id}", response_model=RewardClaimResponse)
async def get_portal_reward_claim(
    claim_id: UUID,
    context: Annotated[PortalContext, Depends(get_portal_context)],
    session: Annotated[AsyncSession, Depends(get_db)],
) -> RewardClaimResponse:
    claim = await reward_claim_service.get_portal_claim(
        session,
        company_id=context.company_id,
        customer_id=context.customer_id,
        claim_id=claim_id,
    )
    return RewardClaimResponse.model_validate(claim)


@router.post("/claims/{claim_id}/cancel", response_model=RewardClaimResponse)
async def cancel_portal_reward_claim(
    claim_id: UUID,
    context: Annotated[PortalContext, Depends(get_portal_context)],
    session: Annotated[AsyncSession, Depends(get_db)],
    request: Request,
) -> RewardClaimResponse:
    event_context = audit_context_from_request(
        request,
        actor_customer_id=context.customer_id,
        actor_type="customer",
    )
    claim = await reward_claim_service.cancel_claim(
        session,
        company_id=context.company_id,
        customer_id=context.customer_id,
        claim_id=claim_id,
        event_context=event_context,
    )
    await audit_log_service.record(
        session,
        company_id=context.company_id,
        action="reward_claim.cancelled",
        entity_type="reward_claim",
        entity_id=claim.id,
        context=event_context,
        after_json={
            "status": claim.status,
            "campaign_id": str(claim.campaign_id),
            "customer_id": str(claim.customer_id),
            "gift_tier_id": str(claim.gift_tier_id),
        },
    )
    await session.commit()
    return RewardClaimResponse.model_validate(claim)
