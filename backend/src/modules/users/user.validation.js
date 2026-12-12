const { body } = require('express-validator');
const { passwordRules } = require('../auth/auth.validation');

const forbiddenProfileFields = ['role', 'isActive', 'password', 'email', 'refreshTokens'];

const updateProfileValidation = [
  ...forbiddenProfileFields.map((field) =>
    body(field).not().exists().withMessage(`Cannot modify protected field: ${field}`)
  ),
  body('fullName')
    .optional()
    .trim()
    .isLength({ min: 2, max: 80 })
    .withMessage('Full name must be between 2 and 80 characters'),
  body('phone')
    .optional()
    .trim()
    .matches(/^\+?[0-9\s-]{7,20}$/)
    .withMessage('Valid phone number is required'),
];

const changePasswordValidation = [
  body('currentPassword').notEmpty().withMessage('Current password is required'),
  passwordRules('newPassword'),
];

module.exports = {
  updateProfileValidation,
  changePasswordValidation,
};
