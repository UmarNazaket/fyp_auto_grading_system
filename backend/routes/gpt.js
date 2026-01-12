const express = require('express');
const router = express.Router();
const gptController = require('../controllers/gptController');

router.post('/generate-questions', gptController.generateQuestions);

module.exports = router;
