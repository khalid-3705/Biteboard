export type Role = "user" | "admin";

export type SessionUser = {
  userId: number;
  name: string;
  email: string;
  role: Role;
  profileImage: string | null;
  createdAt: string;
};

export type AuthUser = Pick<SessionUser, "userId" | "name" | "email" | "role">;

export type RestaurantSummary = {
  restaurantId: number;
  name: string;
  slug: string;
  description: string;
  cuisine: string;
  address: string;
  area: string;
  city: string;
  priceForTwo: number;
  deliveryTimeMin: number;
  deliveryFee: number;
  imageUrl: string;
  coverUrl: string;
  averageRating: number;
  totalReviews: number;
  isAvailable: boolean;
  isFeatured: boolean;
};

export type MenuItem = {
  itemId: number;
  restaurantId: number;
  itemName: string;
  description: string;
  price: number;
  category: string;
  imageUrl: string | null;
  isVeg: boolean;
  isBestseller: boolean;
  availability: "available" | "out_of_stock";
};

export type OrderStatus = "placed" | "preparing" | "out_for_delivery" | "completed" | "cancelled";
export type PaymentStatus = "pending" | "paid" | "failed";
export type ReviewStatus = "approved" | "removed";

export type ReviewView = {
  reviewId: number;
  userId: number;
  userName: string;
  orderId: number;
  orderCode: string;
  rating: number;
  reviewText: string;
  isVerified: boolean;
  status?: ReviewStatus;
  createdAt: string;
  updatedAt: string;
  imageIds: number[];
  reportedByViewer?: boolean;
  restaurantId?: number;
  restaurantName?: string;
  restaurantSlug?: string;
};

export type OrderItemView = {
  itemName: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  isVeg: boolean;
};

export type OrderView = {
  orderId: number;
  orderCode: string;
  userId: number;
  restaurantId: number;
  restaurantName: string;
  restaurantSlug: string;
  restaurantImage: string;
  restaurantArea: string;
  subtotal: number;
  deliveryFee: number;
  tax: number;
  totalAmount: number;
  status: OrderStatus;
  paymentMethod: string;
  paymentStatus: PaymentStatus;
  deliveryName: string;
  deliveryPhone: string;
  deliveryAddress: string;
  deliveryNotes: string | null;
  createdAt: string;
  completedAt: string | null;
  items: OrderItemView[];
  reviewId: number | null;
  reviewRating: number | null;
  reviewStatus: ReviewStatus | null;
};

export type EligibleOrder = {
  orderId: number;
  orderCode: string;
  createdAt: string;
};

export type CartValidationItem = {
  itemId: number;
  itemName: string;
  price: number;
  availability: "available" | "out_of_stock";
  imageUrl: string | null;
  isVeg: boolean;
};

export type CartValidationResponse = {
  restaurant: {
    restaurantId: number;
    name: string;
    slug: string;
    isAvailable: boolean;
    deliveryFee: number;
    deliveryTimeMin: number;
  };
  items: CartValidationItem[];
};

export type AdminStats = {
  totalUsers: number;
  totalOrders: number;
  completedOrders: number;
  countedOrders: number;
  revenue: number;
  approvedReviews: number;
  removedReviews: number;
  openReports: number;
  eventsTracked: number;
};

export type ModerationReport = {
  reportId: number;
  reason: string;
  detail: string;
  status: "open" | "resolved" | "dismissed";
  createdAt: string;
  reporterName: string | null;
};

export type ModerationReview = ReviewView & {
  restaurantName: string;
  restaurantSlug: string;
  reports: ModerationReport[];
};

export type AnalyticsEventName =
  | "restaurant_viewed"
  | "review_section_viewed"
  | "review_submitted"
  | "review_reported"
  | "menu_item_viewed"
  | "add_to_cart"
  | "checkout_started"
  | "order_completed";
