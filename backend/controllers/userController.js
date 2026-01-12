var connection = require('../connection');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const MonkeyLearn = require('monkeylearn');
const { promisify } = require('util');
require('dotenv').config();

const query = promisify(connection.query).bind(connection);

async function loginUser(req, res) {
  try {
    console.log('Login request body:', req.body);  // Debug log
    
    const { university_id, password } = req.body;
    
    if (!university_id || !password) {
      return res.status(400).json({ message: "University ID and password are required" });
    }

    // Use parameterized query to prevent SQL injection
    const users = await query('SELECT * FROM users WHERE university_id = ?', [university_id]);
    
    if (users && users[0]) {
      const user = users[0];
      const isCorrectPass = await bcrypt.compare(password, user.password);
      
      if (isCorrectPass) {
        // Create token with user ID (matching your auth middleware)
        const token = jwt.sign(
          { 
            id: user.id,
            username: user.username,
            email: user.email,
            is_student: user.is_student 
          }, 
          "1234umar",  // Use same secret as auth middleware
          { expiresIn: '24h' }  // Longer expiry
        );
        
        console.log("User logged in:", user);
        
        // Don't send password in response
        const { password: userPassword, ...userWithoutPassword } = user;
        
        return res.json({ 
          success: true,
          user: userWithoutPassword, 
          token: token 
        });
      } else {
        return res.status(401).json({ message: "Incorrect Password" });
      }
    } else {
      return res.status(404).json({ message: "User does not exist" });
    }
    
  } catch (error) {
    console.error('Login error:', error);
    return res.status(500).json({ message: "Login failed", error: error.message });
  }
}

async function registerUser(req, res) {
  try {
    console.log('Register request body:', req.body);  // Debug log
    
    const { name, email, username, password, university_id, is_student } = req.body;
    
    // Validate required fields
    if (!name || !email || !username || !password || !university_id || is_student === undefined) {
      return res.status(400).json({ message: 'All fields are required' });
    }

    // Check if user already exists
    const existingUsers = await query(
      'SELECT id FROM users WHERE email = ? OR username = ? OR university_id = ?', 
      [email, username, university_id]
    );
    
    if (existingUsers.length > 0) {
      return res.status(409).json({ message: 'User with this email, username, or university ID already exists' });
    }

    // Hash password
    const hashedPass = await bcrypt.hash(password, 10);
    
    const insertQuery = `
      INSERT INTO users (name, email, password, username, university_id, is_student)
      VALUES (?, ?, ?, ?, ?, ?)
    `;
    
    const result = await query(insertQuery, [name, email, hashedPass, username, university_id, is_student]);
    
    console.log('User registered with ID:', result.insertId);
    
    return res.status(201).json({ 
      success: true,
      message: 'User registered successfully',
      user_id: result.insertId
    });
    
  } catch (error) {
    console.error('Registration error:', error);
    
    // Handle specific database errors
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ message: 'User already exists with this information' });
    }
    
    return res.status(500).json({ message: "Registration failed", error: error.message });
  }
}

// Get user profile
async function getUserProfile(req, res) {
  try {
    const userId = req.user.id;
    
    const users = await query(
      'SELECT id, name, email, username, university_id, is_student FROM users WHERE id = ?',
      [userId]
    );
    
    if (users.length === 0) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    res.json({ user: users[0] });
    
  } catch (error) {
    console.error('Get profile error:', error);
    res.status(500).json({ message: 'Failed to get user profile', error: error.message });
  }
}

// Update user profile
async function updateUserProfile(req, res) {
  try {
    const userId = req.user.id;
    const { name, email, username } = req.body;
    
    if (!name && !email && !username) {
      return res.status(400).json({ message: 'At least one field is required to update' });
    }
    
    // Build dynamic update query
    let updateFields = [];
    let values = [];
    
    if (name) {
      updateFields.push('name = ?');
      values.push(name);
    }
    if (email) {
      updateFields.push('email = ?');
      values.push(email);
    }
    if (username) {
      updateFields.push('username = ?');
      values.push(username);
    }
    
    values.push(userId);
    
    const updateQuery = `UPDATE users SET ${updateFields.join(', ')} WHERE id = ?`;
    
    await query(updateQuery, values);
    
    res.json({ 
      success: true,
      message: 'Profile updated successfully' 
    });
    
  } catch (error) {
    console.error('Update profile error:', error);
    
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ message: 'Email or username already exists' });
    }
    
    res.status(500).json({ message: 'Failed to update profile', error: error.message });
  }
}

// Change password
async function changePassword(req, res) {
  try {
    const userId = req.user.id;
    const { currentPassword, newPassword } = req.body;
    
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ message: 'Current password and new password are required' });
    }
    
    // Get current user
    const users = await query('SELECT password FROM users WHERE id = ?', [userId]);
    
    if (users.length === 0) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    // Verify current password
    const isCurrentPasswordCorrect = await bcrypt.compare(currentPassword, users[0].password);
    
    if (!isCurrentPasswordCorrect) {
      return res.status(401).json({ message: 'Current password is incorrect' });
    }
    
    // Hash new password
    const hashedNewPassword = await bcrypt.hash(newPassword, 10);
    
    // Update password
    await query('UPDATE users SET password = ? WHERE id = ?', [hashedNewPassword, userId]);
    
    res.json({ 
      success: true,
      message: 'Password changed successfully' 
    });
    
  } catch (error) {
    console.error('Change password error:', error);
    res.status(500).json({ message: 'Failed to change password', error: error.message });
  }
}

function getEmail(req, response) {
  const ml = new MonkeyLearn('eafb5091466111a0419db727f6f9c977fac66db9');
  let model_id = 'ex_YWBmKCP9';
  ml.extractors.extract(model_id, [req.body.text]).then(res => {
    response.json(res.body);
  }).catch(error => {
    console.error('MonkeyLearn error:', error);
    response.status(500).json({ message: 'Email extraction failed', error: error.message });
  });
}

module.exports = {
  loginUser,
  registerUser,
  getUserProfile,
  updateUserProfile,
  changePassword,
  getEmail
};