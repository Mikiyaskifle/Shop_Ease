import 'package:flutter/material.dart';
import 'package:flutter/scheduler.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:fluttertoast/fluttertoast.dart';
import '../services/api_service.dart';
import '../models/user.dart';

class AuthProvider extends ChangeNotifier {
  User? _user;
  bool _isLoading = false;
  bool _isLoggedIn = false;

  User? get user => _user;
  bool get loading => _isLoading;
  bool get isLoggedIn => _isLoggedIn;

  Future<void> init() async {
    _isLoading = true;
    notifyListeners();

    try {
      final token = await ApiService.getToken();
      if (token != null) {
        final response = await ApiService.getUserProfile();
        if (response['success']) {
          _user = User.fromJson(response['data']['user']);
          _isLoggedIn = true;
        }
      }
    } catch (e) {
      print('Error initializing auth: $e');
    } finally {
      _isLoading = false;
      // Use SchedulerBinding to avoid setState during build
      SchedulerBinding.instance.addPostFrameCallback((_) {
        notifyListeners();
      });
    }
  }

  Future<bool> login(String email, String password, {bool isAdmin = false}) async {
    _isLoading = true;
    notifyListeners();

    try {
      final success = await ApiService.login(email, password, isAdmin: isAdmin);
      if (success) {
        await init();
        return true;
      }
      return false;
    } catch (e) {
      print('Login error: $e');
      return false;
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  Future<bool> register(String name, String email, String phone, String password) async {
    _isLoading = true;
    notifyListeners();

    try {
      final success = await ApiService.register(name, email, phone, password);
      if (success) {
        await init();
        return true;
      }
      return false;
    } catch (e) {
      print('Registration error: $e');
      return false;
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  Future<void> logout() async {
    try {
      await ApiService.removeToken();
      _user = null;
      _isLoggedIn = false;
      notifyListeners();
    } catch (e) {
      print('Logout error: $e');
    }
  }

  Future<void> updateUserProfile(Map<String, dynamic> profileData) async {
    try {
      final success = await ApiService.updateUserProfile(profileData);
      if (success) {
        await init();
        Fluttertoast.showToast(msg: 'Profile updated successfully');
      }
    } catch (e) {
      Fluttertoast.showToast(msg: 'Failed to update profile');
    }
  }
}
