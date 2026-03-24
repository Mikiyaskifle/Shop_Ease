import 'package:flutter/material.dart';
import 'user.dart';

class Order {
  final int id;
  final String orderNumber;
  final int userId;
  final String userName;
  final String userEmail;
  final double totalAmount;
  final String status;
  final String paymentMethod;
  final String paymentStatus;
  final String deliveryAddress;
  final String notes;
  final DateTime createdAt;
  final List<OrderItem> items;
  final PaymentVerification? paymentVerification;

  Order({
    required this.id,
    required this.orderNumber,
    required this.userId,
    required this.userName,
    required this.userEmail,
    required this.totalAmount,
    required this.status,
    required this.paymentMethod,
    required this.paymentStatus,
    required this.deliveryAddress,
    required this.notes,
    required this.createdAt,
    required this.items,
    this.paymentVerification,
  });

  factory Order.fromJson(Map<String, dynamic> json) {
    return Order(
      id: json['id'] ?? 0,
      orderNumber: json['order_number'] ?? '',
      userId: json['user_id'] ?? 0,
      userName: json['user_name'] ?? '',
      userEmail: json['user_email'] ?? '',
      totalAmount: (json['total_amount'] ?? 0).toDouble(),
      status: json['status'] ?? 'pending',
      paymentMethod: json['payment_method'] ?? '',
      paymentStatus: json['payment_status'] ?? 'pending',
      deliveryAddress: json['delivery_address'] ?? '',
      notes: json['notes'] ?? '',
      createdAt: DateTime.parse(json['created_at'] ?? DateTime.now().toIso8601String()),
      items: (json['items'] as List<dynamic>?)
              ?.map((item) => OrderItem.fromJson(item))
              .toList() ?? [],
      paymentVerification: json['payment_verification'] != null
          ? PaymentVerification.fromJson(json['payment_verification'])
          : null,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'order_number': orderNumber,
      'user_id': userId,
      'user_name': userName,
      'user_email': userEmail,
      'total_amount': totalAmount,
      'status': status,
      'payment_method': paymentMethod,
      'payment_status': paymentStatus,
      'delivery_address': deliveryAddress,
      'notes': notes,
      'created_at': createdAt.toIso8601String(),
      'items': items.map((item) => item.toJson()).toList(),
      'payment_verification': paymentVerification?.toJson(),
    };
  }

  String get formattedDate {
    return '${createdAt.day}/${createdAt.month}/${createdAt.year}';
  }
}

class OrderItem {
  final int id;
  final int orderId;
  final int productId;
  final String productName;
  final double price;
  final int quantity;
  final List<String> images;

  OrderItem({
    required this.id,
    required this.orderId,
    required this.productId,
    required this.productName,
    required this.price,
    required this.quantity,
    required this.images,
  });

  factory OrderItem.fromJson(Map<String, dynamic> json) {
    return OrderItem(
      id: json['id'] ?? 0,
      orderId: json['order_id'] ?? 0,
      productId: json['product_id'] ?? 0,
      productName: json['product_name'] ?? '',
      price: (json['price'] ?? 0).toDouble(),
      quantity: json['quantity'] ?? 0,
      images: List<String>.from(json['images'] ?? []),
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'order_id': orderId,
      'product_id': productId,
      'product_name': productName,
      'price': price,
      'quantity': quantity,
      'images': images,
    };
  }
}

class PaymentVerification {
  final int id;
  final int orderId;
  final String status;
  final String? screenshotPath;
  final String? rejectionReason;
  final DateTime createdAt;
  final DateTime? verifiedAt;
  final int? verifiedBy;

  PaymentVerification({
    required this.id,
    required this.orderId,
    required this.status,
    required this.createdAt,
    this.screenshotPath,
    this.rejectionReason,
    this.verifiedAt,
    this.verifiedBy,
  });

  factory PaymentVerification.fromJson(Map<String, dynamic> json) {
    return PaymentVerification(
      id: json['id'] ?? 0,
      orderId: json['order_id'] ?? 0,
      status: json['status'] ?? 'pending',
      screenshotPath: json['screenshot_path'],
      rejectionReason: json['rejection_reason'],
      createdAt: DateTime.parse(json['created_at'] ?? DateTime.now().toIso8601String()),
      verifiedAt: json['verified_at'] != null ? DateTime.parse(json['verified_at']) : null,
      verifiedBy: json['verified_by'],
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'order_id': orderId,
      'status': status,
      'screenshot_path': screenshotPath,
      'rejection_reason': rejectionReason,
      'created_at': createdAt.toIso8601String(),
      'verified_at': verifiedAt?.toIso8601String(),
      'verified_by': verifiedBy,
    };
  }

  Color getStatusColor() {
    switch (status) {
      case 'delivered':
        return Colors.green;
      case 'processing':
        return Colors.blue;
      case 'shipped':
        return Colors.purple;
      case 'cancelled':
        return Colors.red;
      default:
        return Colors.orange;
    }
  }
}
