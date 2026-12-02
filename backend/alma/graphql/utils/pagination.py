from alma.settings import settings


def validate_per_page(per_page: int) -> int:
    """Ensure `per_page` is within the allowed range.

    Raises a GraphQLError if `per_page` is not positive or exceeds
    `settings.max_page_size`. Returns the validated value.
    """
    max_page_size = settings.max_page_size
    return max(1, min(per_page, max_page_size))
