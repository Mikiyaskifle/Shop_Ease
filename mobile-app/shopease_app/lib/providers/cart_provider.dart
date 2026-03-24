import 'package:flutter/material.dart';
import 'package:fluttertoast/fluttertoast.dart';
import '../models/cart.dart';
import '../services/api_service.dart';

class CartProvider extends ChangeNotifier {
  Cart _cart = Cart(items: [], totalPrice: 0.0);
  bool _isLoading = false;

  Cart get cart => _cart;
  List<CartItem> get cartItems => _cart.items;
  double get totalAmount => _cart.totalPrice;
  bool get isLoading => _isLoading;

  Future<void> init() async {
    await loadCart();
  }

  Future<void> loadCart() async {
    _isLoading = true;
    notifyListeners();
    
    try {
      final response = await ApiService.getCart();
      if (response['success'] == true) {
        _cart = Cart.fromJson(response['data']['cart']);
        notifyListeners();
      }
    } catch (e) {
      print('Error loading cart: $e');
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  Future<void> addToCart(int productId, String productName, double price, int quantity) async {
    try {
      final response = await ApiService.addToCart(productId, quantity);
      if (response['success'] == true) {
        _cart.items.add(CartItem(
          id: DateTime.now().millisecondsSinceEpoch,
          productId: productId,
          productName: productName,
          price: price,
          quantity: quantity,
          stockQuantity: 100,
          images: [],
          rating: 0.0,
          reviewCount: 0,
          available: true,
          createdAt: DateTime.now(),
          totalPrice: price * quantity,
        ));
        _updateTotalPrice();
        notifyListeners();
        Fluttertoast.showToast(msg: 'Added to cart');
      }
    } catch (e) {
      Fluttertoast.showToast(msg: 'Failed to add to cart');
    }
  }

  Future<void> updateQuantity(int productId, int quantity) async {
    try {
      final response = await ApiService.updateCartItem(productId, quantity);
      if (response['success'] == true) {
        final itemIndex = _cart.items.indexWhere((item) => item.productId == productId);
        if (itemIndex != -1) {
          _cart.items[itemIndex] = _cart.items[itemIndex].copyWith(quantity: quantity);
          _updateTotalPrice();
          notifyListeners();
        }
      }
    } catch (e) {
      Fluttertoast.showToast(msg: 'Failed to update quantity');
    }
  }

  Future<void> removeFromCart(int productId) async {
    try {
      final response = await ApiService.removeFromCart(productId);
      if (response['success'] == true) {
        _cart.items.removeWhere((item) => item.productId == productId);
        _updateTotalPrice();
        notifyListeners();
      }
    } catch (e) {
      Fluttertoast.showToast(msg: 'Failed to remove from cart');
    }
  }

  Future<void> clearCart() async {
    try {
      final response = await ApiService.clearCart();
      if (response['success'] == true) {
        _cart = Cart(items: [], totalPrice: 0.0);
        notifyListeners();
      }
    } catch (e) {
      Fluttertoast.showToast(msg: 'Failed to clear cart');
    }
  }

  void _updateTotalPrice() {
    final totalPrice = _cart.items.fold(0.0, (sum, item) => sum + (item.totalPrice ?? 0.0));
    _cart = _cart.copyWith(totalPrice: totalPrice);
  }
}
