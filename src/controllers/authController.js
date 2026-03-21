import argon2 from 'argon2';
import { v4 as uuidv4 } from 'uuid';
import { getDB } from '../config/db.js';
import { generateToken } from '../utils/jwt.js';
import { registerSchema, loginSchema } from '../utils/validation.js';

export const registerUser = async (req, res, next) => {
  try {
    const { error, value } = registerSchema.validate(req.body);
    if (error) {
      res.status(400);
      return next(error);
    }

    const { email, password, name } = value;
    const db = getDB();
    const usersCollection = db.collection('users');

    // Check if user exists
    const existingUser = await usersCollection.findOne({ email });
    if (existingUser) {
      res.status(400);
      return next(new Error('User already exists'));
    }

    // Hash password using full argon2 algorithm
    const hashedPassword = await argon2.hash(password);

    // Create user document
    const user = {
      userId: uuidv4(),
      email,
      password: hashedPassword,
      name,
      createdAt: new Date(),
      updatedAt: new Date()
    };

    const result = await usersCollection.insertOne(user);
    if (!result.insertedId) {
      res.status(500);
      return next(new Error('Error inserting user data'));
    }

    // Generate JWT token
    const token = generateToken({ userId: user.userId, email: user.email });

    res.status(201).json({
      success: true,
      data: {
        userId: user.userId,
        email: user.email,
        name: user.name,
      },
      token
    });
  } catch (err) {
    next(err);
  }
};

export const loginUser = async (req, res, next) => {
  try {
    const { error, value } = loginSchema.validate(req.body);
    if (error) {
      res.status(400);
      return next(error);
    }

    const { email, password } = value;
    const db = getDB();
    const usersCollection = db.collection('users');

    // Find user by email
    const user = await usersCollection.findOne({ email });
    if (!user) {
      res.status(401);
      return next(new Error('Invalid credentials'));
    }

    // Verify password matching
    const isMatch = await argon2.verify(user.password, password);
    if (!isMatch) {
      res.status(401);
      return next(new Error('Invalid credentials'));
    }

    // Generate JWT token
    const token = generateToken({ userId: user.userId, email: user.email });

    res.status(200).json({
      success: true,
      data: {
        userId: user.userId,
        email: user.email,
        name: user.name
      },
      token
    });
  } catch (err) {
    next(err);
  }
};

export const getProfile = async (req, res, next) => {
  try {
    const db = getDB();
    const usersCollection = db.collection('users');
    
    // req.user logic comes from authMiddleware
    const userId = req.user.userId;

    const user = await usersCollection.findOne(
      { userId },
      { projection: { password: 0, _id: 0 } }
    );

    if (!user) {
      res.status(404);
      return next(new Error('User not found'));
    }

    res.status(200).json({
      success: true,
      data: user
    });
  } catch (err) {
    next(err);
  }
};
