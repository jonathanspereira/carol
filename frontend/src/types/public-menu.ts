export type PaymentMethod = 'PIX' | 'CASH' | 'DEBIT_CARD' | 'CREDIT_CARD';
export type OrderType = 'DELIVERY' | 'PICKUP';

export interface PublicCompanyInfo {
  slug: string;
  name: string;
  logoUrl: string | null;
  bannerUrl: string | null;
  description: string | null;
  contactPhone: string | null;
  whatsappNumber: string | null;
  address: string | null;
  currency: string;
  timezone: string;
  locale: string;
  deliveryEnabled: boolean;
  pickupEnabled: boolean;
  minimumOrderAmount: string;
  deliveryFee: string;
  deliveryCondominiums: string[];
  freeDeliveryThreshold: string | null;
  estimatedPrepMinutes: number;
  acceptedPaymentMethods: PaymentMethod[];
}

export interface StoreScheduleItem {
  dayIndex: number;
  dayLabel: string;
  open: string;
  close: string;
  enabled: boolean;
}

export interface StoreOperatingStatus {
  isOpen: boolean;
  acceptingOrders: boolean;
  reason: string | null;
  nextOpeningLabel: string | null;
  schedule: StoreScheduleItem[];
}

export interface PublicCategory {
  id: string;
  name: string;
  slug: string | null;
  color: string | null;
  sortOrder: number;
}

export interface PublicVariation {
  id: string;
  name: string;
  value: string;
  priceDelta: string;
}

export interface PublicOptionValue {
  value: string;
  priceDelta: string;
}

export interface PublicProductOption {
  id: string;
  name: string;
  type: 'VARIATION_OPTION' | 'ADDON' | 'CUSTOMIZATION' | string;
  priceDelta: string;
  required: boolean;
  minSelect: number;
  maxSelect: number;
  values: PublicOptionValue[];
}

export interface PublicProduct {
  id: string;
  categoryId: string | null;
  categoryName: string | null;
  name: string;
  description: string | null;
  imageUrl: string | null;
  salePrice: string;
  available: boolean;
  supportsHalfAndHalf: boolean;
  allowsAddons: boolean;
  variations: PublicVariation[];
  options: PublicProductOption[];
}

export interface HalfAndHalfFlavor {
  id: string;
  name: string;
  description: string | null;
  imageUrl: string | null;
  salePrice: string;
  variations: PublicVariation[];
}

export interface PublicProductDetail extends PublicProduct {
  halfAndHalfFlavors: HalfAndHalfFlavor[];
}

export interface PublicComboItem {
  id: string;
  productId: string;
  quantity: number;
  optional: boolean;
  priceDelta: string;
  product: {
    id: string;
    name: string;
    salePrice: string;
    imageUrl: string | null;
    available: boolean;
    variations: PublicVariation[];
    options: PublicProductOption[];
  };
}

export interface PublicComboChoiceGroup { id: string; name: string; required: boolean; minSelect: number; maxSelect: number; productIds: string[]; }

export interface PublicCombo {
  anchorProductId?: string | null;
  choiceGroups?: PublicComboChoiceGroup[];
  id: string;
  name: string;
  description: string | null;
  imageUrl: string | null;
  comboPrice: string;
  individualTotal: string;
  discount: string;
  available: boolean;
  items: PublicComboItem[];
}

export interface PublicMenuResponse {
  company: PublicCompanyInfo;
  operatingStatus: StoreOperatingStatus;
  categories: PublicCategory[];
  products: PublicProduct[];
  combos: PublicCombo[];
}

export interface SelectedOptionInput {
  optionId: string;
  values?: string[];
  quantity?: number;
}

export interface ComboItemCustomizationInput {
  productId: string;
  variationId?: string;
  selectedOptions?: SelectedOptionInput[];
}

export interface PublicCartItem {
  cartItemId: string;
  kind: 'PRODUCT' | 'COMBO';
  productId?: string;
  comboId?: string;
  name: string;
  imageUrl?: string | null;
  variationId?: string;
  variationLabel?: string;
  halfAndHalf?: boolean;
  secondFlavorProductId?: string;
  secondFlavorName?: string;
  selectedOptions?: SelectedOptionInput[];
  comboSelectedProductIds?: string[];
  comboGroupSelections?: Array<{ groupId: string; productIds: string[] }>;
  wantsSache?: boolean;
  comboItemCustomizations?: ComboItemCustomizationInput[];
  customizationSummary: string[];
  notes?: string;
  quantity: number;
  estimatedUnitPrice: string;
  estimatedTotal: string;
  available: boolean;
  priceChanged?: boolean;
}

export interface PublicOrderItemPayload {
  productId?: string;
  comboId?: string;
  variationId?: string;
  quantity: number;
  halfAndHalf?: boolean;
  secondFlavorProductId?: string;
  selectedOptions?: SelectedOptionInput[];
  comboSelectedProductIds?: string[];
  comboItemCustomizations?: ComboItemCustomizationInput[];
  notes?: string;
}

export interface PublicQuoteResponse {
  items: Array<{
    name: string;
    quantity: number;
    unitPrice: string;
    additions: string;
    lineTotal: string;
  }>;
  subtotal: string;
  additionsTotal: string;
  discountTotal: string;
  deliveryFee: string;
  total: string;
  minimumOrderAmount: string;
  meetsMinimumOrder: boolean;
  freeDeliveryThreshold: string | null;
}

export interface PublicDeliveryAddress {
  postalCode?: string;
  street: string;
  number?: string;
  neighborhood: string;
  complement?: string;
  city?: string;
  state?: string;
  reference?: string;
}

export interface PublicCreateOrderPayload {
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  orderType: OrderType;
  deliveryAddress?: PublicDeliveryAddress;
  deliveryInstructions?: string;
  paymentMethod: PaymentMethod;
  changeFor?: number;
  notes?: string;
  couponCode?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  utmContent?: string;
  utmTerm?: string;
  idempotencyKey?: string;
  items: PublicOrderItemPayload[];
}

export interface PublicOrderTrackingResponse {
  orderNumber: string;
  trackingToken: string;
  source: 'INTERNAL' | 'ONLINE';
  status: string;
  statusLabel: string;
  paymentStatus: string;
  paymentStatusLabel: string;
  paymentMethod: PaymentMethod | null;
  pixCopyPaste: string | null;
  changeFor: string | null;
  orderType: OrderType;
  customerFirstName: string;
  subtotal: string;
  additionsTotal: string;
  discountTotal: string;
  deliveryFee: string;
  total: string;
  estimatedPrepMinutes: number;
  estimatedDeliveryAt: string | null;
  deliveryStatus: string | null;
  createdAt: string;
  updatedAt: string;
  cancelledAt: string | null;
  cancellationReason: string | null;
  items: Array<{
    name: string;
    quantity: number;
    unitPrice: string;
    additions: string;
    total: string;
    customization?: unknown;
    notes?: string | null;
  }>;
  company: {
    name: string;
    slug: string | null;
    whatsappNumber: string | null;
    contactPhone: string | null;
    address: string | null;
  };
}
