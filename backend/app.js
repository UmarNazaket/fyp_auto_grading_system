var createError = require('http-errors');
var express = require('express');
var path = require('path');
var cookieParser = require('cookie-parser');
var logger = require('morgan');
var cors = require('cors');

// Route imports
var indexRouter = require('./routes/index');
var usersRouter = require('./routes/users');
var gptRouter = require('./routes/gpt');
var teacherRoutes = require('./routes/teacher');
var studentRoutes = require('./routes/student');
var adminRoutes = require('./routes/admin');

// Middleware imports
const { authenticateToken } = require('./util/middleware/authMiddleware');

var pool = require('./connection');
var app = express();

// Check DB connection
pool.getConnection((err, connection) => {
  if (err) {
    console.error('❌ Error connecting to the database:', err.message);
  } else {
    console.log('✅ Connected to the MySQL database.');
    connection.release(); // Always release connection back to pool
  }
});

app.use(cors({
  origin: 'http://localhost:4200',
  credentials: true
}));

// view engine setup
app.set('views', path.join(__dirname, 'views'));
app.set('view engine', 'jade');

app.use(logger('dev'));
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));
app.use(cookieParser());
app.use(express.static(path.join(__dirname, 'public')));

// Public routes (no authentication required)
// app.use('/', indexRouter);
app.use('/users', usersRouter);

// Protected routes (require authentication)
app.use('/gpt', authenticateToken, gptRouter);
app.use('/teacher', teacherRoutes); // teacherRoutes already include auth middleware
app.use('/students', studentRoutes); // studentRoutes already include auth middleware
app.use('/admin', adminRoutes); // adminRoutes include auth + admin middleware

// catch 404 and forward to error handler
app.use(function (req, res, next) {
  next(createError(404));
});

// error handler
app.use(function (err, req, res, next) {
  // set locals, only providing error in development
  res.locals.message = err.message;
  res.locals.error = req.app.get('env') === 'development' ? err : {};

  // render the error page
  res.status(err.status || 500);
  res.render('error');
});

module.exports = app;