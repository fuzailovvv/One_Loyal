from typing import Any


def get_localized_value(
    i18n_map: dict | None,
    locale: str,
    default_locale: str = "en",
) -> str | None:
    if not i18n_map:
        return None
    # exact match
    if locale in i18n_map and i18n_map[locale]:
        return i18n_map[locale]
    # default locale
    if default_locale in i18n_map and i18n_map[default_locale]:
        return i18n_map[default_locale]
    # any available
    for v in i18n_map.values():
        if v:
            return v
    return None


def ensure_i18n_defaults(
    value: str | None,
    default_locale: str = "en",
) -> dict[str, str] | None:
    if value is None:
        return None
    return {default_locale: value}


def localize_field(obj: Any, field: str, locale: str) -> None:
    """Mutate obj.field with the localized value from obj.field_i18n."""
    i18n_map = getattr(obj, f"{field}_i18n", None)
    localized = get_localized_value(i18n_map, locale)
    if localized:
        setattr(obj, field, localized)


def localize_fields(obj: Any, fields: list[str], locale: str) -> None:
    """Localize multiple fields on an object in-place."""
    for field in fields:
        localize_field(obj, field, locale)


def get_request_locale(request: Any) -> str:
    """Extract locale from request.state, defaulting to 'en'."""
    return getattr(getattr(request, "state", None), "locale", "en")
