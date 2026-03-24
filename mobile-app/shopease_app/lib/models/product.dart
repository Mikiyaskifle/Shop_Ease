class Product {
  final int id;
  final String name;
  final String description;
  final double price;
  final int stockQuantity;
  final List<String> images;
  final double rating;
  final int reviewCount;
  final String categoryName;
  final DateTime createdAt;
  bool available;

  Product({
    required this.id,
    required this.name,
    required this.description,
    required this.price,
    required this.stockQuantity,
    required this.images,
    this.rating = 0.0,
    this.reviewCount = 0,
    this.categoryName = '',
    required this.createdAt,
    this.available = true,
  });

  factory Product.fromJson(Map<String, dynamic> json) {
    return Product(
      id: json['id'],
      name: json['name'] ?? '',
      description: json['description'] ?? '',
      price: (json['price'] ?? 0).toDouble(),
      stockQuantity: json['stock_quantity'] ?? 0,
      images: List<String>.from(json['images'] ?? []),
      rating: (json['rating'] ?? 0).toDouble(),
      reviewCount: json['review_count'] ?? 0,
      categoryName: json['category_name'] ?? '',
      createdAt: DateTime.parse(json['created_at'] ?? DateTime.now().toIso8601String()),
      available: json['available'] ?? (json['is_active'] ?? true),
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'name': name,
      'description': description,
      'price': price,
      'stock_quantity': stockQuantity,
      'images': images,
      'rating': rating,
      'review_count': reviewCount,
      'category_name': categoryName,
      'created_at': createdAt.toIso8601String(),
      'available': available,
    };
  }

  Product copyWith({
    int? id,
    String? name,
    String? description,
    double? price,
    int? stockQuantity,
    List<String>? images,
    double? rating,
    int? reviewCount,
    String? categoryName,
    DateTime? createdAt,
    bool? available,
  }) {
    return Product(
      id: id ?? this.id,
      name: name ?? this.name,
      description: description ?? this.description,
      price: price ?? this.price,
      stockQuantity: stockQuantity ?? this.stockQuantity,
      images: images ?? this.images,
      rating: rating ?? this.rating,
      reviewCount: reviewCount ?? this.reviewCount,
      categoryName: categoryName ?? this.categoryName,
      createdAt: createdAt ?? this.createdAt,
      available: available ?? this.available,
    );
  }

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is Product && runtimeType == other.runtimeType && id == other.id;

  @override
  int get hashCode => id.hashCode;

  @override
  String toString() {
    return 'Product{id: $id, name: $name, price: $price, rating: $rating}';
  }
}

class Category {
  final int id;
  final String name;
  final String description;
  final String? imageUrl;
  final int productCount;
  final DateTime createdAt;

  Category({
    required this.id,
    required this.name,
    required this.description,
    this.imageUrl,
    this.productCount = 0,
    required this.createdAt,
  });

  factory Category.fromJson(Map<String, dynamic> json) {
    return Category(
      id: json['id'],
      name: json['name'] ?? '',
      description: json['description'] ?? '',
      imageUrl: json['image_url'],
      productCount: json['product_count'] ?? 0,
      createdAt: DateTime.parse(json['created_at'] ?? DateTime.now().toIso8601String()),
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'name': name,
      'description': description,
      'image_url': imageUrl,
      'product_count': productCount,
      'created_at': createdAt.toIso8601String(),
    };
  }
}
