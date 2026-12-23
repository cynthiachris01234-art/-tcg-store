import type { Product } from '@/types';

const TYPE_LABELS: Record<string, string> = {
  case: 'Case',
  etb: 'Elite Trainer Box',
  upc: 'Ultra Premium Collection',
  spc: 'Super Premium Collection',
  bundle: 'Booster Bundle',
  premium_collection: 'Premium Collection',
  display_case: 'Display Case',
  poster_collection: 'Poster Collection',
  booster_pack: 'Booster Pack',
  blister: 'Blister Pack',
  build_battle: 'Build & Battle Box',
  booster_box: 'Booster Box',
};

const FORM_WORD =
  /\b(box|boxes|case|cases|tin|tins|etb|bundle|bundles|pack|packs|blister|blisters|collection|collections|display|deck|decks|kit|chest)\b/i;

function rawTypeLabel(product: Product): string {
  if (product.product_type === 'bulk_lot' || product.product_type === 'single_card') return '';
  return TYPE_LABELS[product.product_type] ?? 'Booster Box';
}

/** Type words to append to a product name, without repeating words already in the name. */
export function productTypeSuffix(product: Product): string {
  const name = product.set_name;
  const label = rawTypeLabel(product);
  if (!label) return '';

  const lower = name.toLowerCase();
  const labelLower = label.toLowerCase();
  if (lower.includes(labelLower)) return '';

  if (product.product_type === 'display_case') {
    if (/\bdisplay\b/i.test(name) && !/\bcase\b/i.test(name)) return 'Case';
    if (/\bdisplay\b/i.test(name) || /\bcase\b/i.test(name)) return '';
  }

  // Many tins, boxes and decks are tagged premium_collection in the catalog.
  if (product.product_type === 'premium_collection' && !/premium collection/i.test(name)) {
    return '';
  }

  if (FORM_WORD.test(name)) return '';
  return label;
}

export function productDisplayName(product: Product): string {
  const base =
    product.product_type === 'single_card' && product.card_name
      ? product.card_name
      : product.set_name;
  const suffix = product.product_type === 'single_card' ? '' : productTypeSuffix(product);
  return suffix ? `${base} ${suffix}` : base;
}

function fitTitle(core: string): MetadataTitle {
  const branded = `${core} | Apex TCG`;
  if (branded.length <= 65) return core;
  if (core.length <= 65) return { absolute: core };
  const clipped = core.slice(0, 62).replace(/\s+\S*$/, '').trimEnd();
  return { absolute: `${clipped || core.slice(0, 62)}…` };
}

type MetadataTitle = string | { absolute: string };

export function productTitle(product: Product): MetadataTitle {
  const lang = product.language.toUpperCase();
  return fitTitle(`${productDisplayName(product)} (${lang})`);
}

export function productDescription(product: Product): string {
  const name = productDisplayName(product).replace(/^the\s+/i, '');
  const lang = product.language.toUpperCase();
  return `Buy the ${name} (${lang}) sealed and authentic at $${product.our_price_usd.toFixed(2)}. Fast, insured shipping from Apex TCG.`;
}
