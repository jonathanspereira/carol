export declare class OrderItemDto {
    productId?: string;
    discountType?: 'VALUE' | 'PERCENT';
    variationId?: string;
    name?: string;
    quantity: number;
    discount?: number;
    additions?: number;
    halfAndHalf?: boolean;
    secondFlavorProductId?: string;
    customization?: unknown;
    notes?: string;
}
export declare class CreateOrderDto {
    customerId?: string;
    orderType?: 'DELIVERY' | 'PICKUP';
    orderDiscount?: number;
    orderDiscountType?: 'VALUE' | 'PERCENT';
    deliveryFee?: number;
    notes?: string;
    deliveryInstructions?: string;
    deliveryAddress?: unknown;
    estimatedDeliveryAt?: string;
    cashSessionId?: string;
    idempotencyKey?: string;
    status?: string;
    items: OrderItemDto[];
}
export declare class UpdateOrderStatusDto {
    status: string;
}
