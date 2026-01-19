const jwt = require('jsonwebtoken');
const pool = require('../../connection');
const { promisify } = require('util');

const query = promisify(pool.query).bind(pool);

// Authentication middleware
const authenticateToken = async (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

  if (!token) {
    return res.status(401).json({ message: 'Access token required' });
  }

  try {
    const decoded = jwt.verify(token, "1234umar");

    // Get fresh user data from database
    const user = await query(
      'SELECT id, name, email, username, university_id, role FROM users WHERE id = ?',
      [decoded.id]
    );

    if (user.length === 0) {
      return res.status(401).json({ message: 'Invalid token' });
    }

    req.user = user[0];
    next();
  } catch (error) {
    console.log(error);
    return res.status(403).json({ message: 'Invalid or expired token' });
  }
};

// Teacher-only middleware
const requireTeacher = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({ message: 'Authentication required' });
  }

  if (req.user.role !== 'teacher') {
    return res.status(403).json({ message: 'Teacher access required' });
  }

  next();
};

// Student-only middleware
const requireStudent = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({ message: 'Authentication required' });
  }

  if (req.user.role !== 'student') {
    return res.status(403).json({ message: 'Student access required' });
  }

  next();
};

// Admin-only middleware
const requireAdmin = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({ message: 'Authentication required' });
  }

  if (req.user.role !== 'admin') {
    return res.status(403).json({ message: 'Admin access required' });
  }

  next();
};

module.exports = {
  authenticateToken,
  requireTeacher,
  requireStudent,
  requireAdmin
};