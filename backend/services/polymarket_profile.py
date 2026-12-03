"""Fetch public wallet profile names from Polymarket Gamma."""

import asyncio

import httpx
from loguru import logger
from msgspec import DecodeError, Struct, ValidationError, json

from schemas import WalletProfile

GAMMA_PROFILE_URL = "https://gamma-api.polymarket.com/public-profile"
PROFILE_TIMEOUT_SECONDS = 5.0


class _GammaProfile(Struct):
    """Only the Gamma fields this service consumes; extras are ignored."""

    name: str | None = None
    pseudonym: str | None = None


class ProfileNotFoundError(Exception):
    """Gamma has no public profile for the requested wallet."""


class ProfileUnavailableError(Exception):
    """Gamma could not be reached or returned an unusable response."""


def _clean_name(value: str | None) -> str | None:
    """Return a trimmed name, or ``None`` when it is blank or absent.

    Args:
        value: Raw name from Gamma, possibly ``None``.

    Returns:
        The trimmed name, or ``None`` when there is no usable name.
    """
    if value is None:
        return None
    cleaned = value.strip()
    return cleaned or None


async def fetch_wallet_profile(wallet: str) -> WalletProfile:
    """Fetch a wallet's public display names from Gamma.

    Args:
        wallet: Hex wallet address to look up (case-insensitive).

    Returns:
        The public name and pseudonym, with blank values normalized to
        ``None``.

    Raises:
        ProfileNotFoundError: If Gamma returns 404 for the address.
        ProfileUnavailableError: If the request times out, fails at the
            transport or HTTP level, or returns an undecodable response.
    """
    address = wallet.lower()
    try:
        async with asyncio.timeout(PROFILE_TIMEOUT_SECONDS):
            async with httpx.AsyncClient(timeout=PROFILE_TIMEOUT_SECONDS) as client:
                response = await client.get(
                    GAMMA_PROFILE_URL, params={"address": address}
                )
    except (TimeoutError, httpx.HTTPError) as exc:
        logger.warning(
            "Gamma profile request failed for {address}: {error}",
            address=address,
            error=exc,
        )
        raise ProfileUnavailableError from exc

    if response.status_code == 404:
        raise ProfileNotFoundError
    if not 200 <= response.status_code < 300:
        logger.warning(
            "Gamma profile returned {status} for {address}",
            status=response.status_code,
            address=address,
        )
        raise ProfileUnavailableError

    try:
        profile = json.decode(response.content, type=_GammaProfile)
    except (DecodeError, ValidationError) as exc:
        logger.warning(
            "Gamma profile response undecodable for {address}: {error}",
            address=address,
            error=exc,
        )
        raise ProfileUnavailableError from exc

    return WalletProfile(
        name=_clean_name(profile.name),
        pseudonym=_clean_name(profile.pseudonym),
    )
