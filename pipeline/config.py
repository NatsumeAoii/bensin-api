import os

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
PRICE_FILE = os.path.join(ROOT, 'price.json')
RAW_DIR = os.path.join(ROOT, 'raw')
DEFAULT_API_BASE = 'https://api.web.mypertamina.id'
# The price and location endpoints share the same CloudFront country allowlist.
# Use the Indonesian relay when configured, otherwise call the API directly.
API_BASE = (
    os.environ.get('PERTAMINA_API_BASE')
    or os.environ.get('LOCATION_API_BASE')
    or DEFAULT_API_BASE
)
API_TOKEN = (
    os.environ.get('PERTAMINA_API_TOKEN')
    or os.environ.get('LOCATION_API_TOKEN')
    or ''
)
PRICING_SOURCE_URL = f'{API_BASE}/v2/price/check-source?code=PRICING_SOURCE'
UPSTREAM_URL = f'{API_BASE}/price'
PRICE_URL_BY_SOURCE = {
    'NOPROFIT': UPSTREAM_URL,
    'PROFIT': f'{API_BASE}/v2/price',
}
OUT_DIR = os.path.join(ROOT, 'v1')
PROV_DIR = os.path.join(OUT_DIR, 'provinsi')

PRODUCT_CANONICAL_MAP = {
    'PERTALITE': 'PERTALITE',
    'PERTAMAX': 'PERTAMAX',
    'PERTAMAX TURBO': 'PERTAMAX TURBO',
    'PERTAMAX GREEN 95': 'PERTAMAX GREEN 95',
    'PERTAMAX GREEN': 'PERTAMAX GREEN 95',
    'DEXLITE': 'DEXLITE',
    'PERTAMINA DEX': 'PERTAMINA DEX',
    'PERTADEX': 'PERTAMINA DEX',
    'SOLAR': 'BIOSOLAR',
    'BIO SOLAR': 'BIOSOLAR',
    'BIOSOLAR': 'BIOSOLAR',
    'PERTAMINA BIOSOLAR SUBSIDI': 'BIOSOLAR',
    'PERTAMINA BIOSOLAR NON SUBSIDI': 'BIOSOLAR NON SUBSIDI',
}
