class Cart {
  final List<CartItem> items;
  final double totalPrice;

  Cart({
    required this.items,
    required this.totalPrice,
  });

  factory Cart.fromJson(Map<String, dynamic> json) {
    return Cart(
      items: (json['items'] as List<dynamic>?)
              ?.map((item) => CartItem.fromJson(item))
              .toList() ?? [],
      totalPrice: (json['total_price'] ?? 0.0).toDouble(),
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'items': items.map((item) => item.toJson()).toList(),
      'total_price': totalPrice,
    };
  }

  Cart copyWith({
    List<CartItem>? items,
    double? totalPrice,
  }) {
    return Cart(
      items: items ?? this.items,
      totalPrice: totalPrice ?? this.totalPrice,
    );
  }
}

class CartItem {
  final int id;
  final int productId;
  final String productName;
  final double price;
  final int quantity;
  final int stockQuantity;
  final List<String> images;
  final double rating;
  final int reviewCount;
  final bool available;
  final DateTime createdAt;
  final double totalPrice;

  CartItem({
    required this.id,
    required this.productId,
    required this.productName,
    required this.price,
    required this.quantity,
    required this.stockQuantity,
    required this.images,
    required this.rating,
    required this.reviewCount,
    required this.available,
    required this.createdAt,
    required this.totalPrice,
  });

  factory CartItem.fromJson(Map<String, dynamic> json) {
    return CartItem(
      id: json['id'] ?? 0,
      productId: json['product_id'] ?? 0,
      productName: json['product_name'] ?? '',
      price: (json['price'] ?? 0).toDouble(),
      quantity: json['quantity'] ?? 0,
      stockQuantity: json['stock_quantity'] ?? 0,
      images: List<String>.from(json['images'] ?? []),
      rating: (json['rating'] ?? 0).toDouble(),
      reviewCount: json['review_count'] ?? 0,
      available: json['available'] ?? true,
      createdAt: DateTime.parse(json['created_at'] ?? DateTime.now().toIso8601String()),
      totalPrice: (json['total_price'] ?? 0).toDouble(),
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'product_id': productId,
      'product_name': productName,
      'price': price,
      'quantity': quantity,
      'stock_quantity': stockQuantity,
      'images': images,
      'rating': rating,
      'review_count': reviewCount,
      'available': available,
      'created_at': createdAt.toIso8601String(),
      'total_price': totalPrice,
    };
  }

  CartItem copyWith({
    int? quantity,
    double? totalPrice,
  }) {
    return CartItem(
      id: id,
      productId: productId,
      productName: productName,
      price: price,
      quantity: quantity ?? this.quantity,
      stockQuantity: stockQuantity,
      images: images,
      rating: rating,
      reviewCount: reviewCount,
      available: available,
      createdAt: createdAt,
      totalPrice: totalPrice ?? this.totalPrice,
    );
  }
}
