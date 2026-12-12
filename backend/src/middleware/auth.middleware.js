const ApiError = require('../utils/ApiError');
const { verifyAccessToken } = require('../utils/token');
const User = require('../modules/users/user.model');

const extractBearerToken = (req) => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  return null;
};

const authenticate = async (req, _res, next) => {
  try {
    const token = extractBearerToken(req);
    if (!token) {
      return next(new ApiError(401, 'Authentication token is required'));
    }

    let payload;
    try {
      payload = verifyAccessToken(token);
    } catch (err) {
      if (err.name === 'TokenExpiredError') {
        return next(new ApiError(401, 'Access token has expired'));
      }
      return next(new ApiError(401, 'Invalid access token'));
    }

    if (payload.type !== 'access' || !payload.sub) {
      return next(new ApiError(401, 'Invalid access token payload'));
    }

    const user = await User.findById(payload.sub);
    if (!user || !user.isActive) {
      return next(new ApiError(401, 'User account is inactive or no longer exists'));
    }

    if (user.passwordChangedAt) {
      const changedAtSeconds = Math.floor(user.passwordChangedAt.getTime() / 1000);
      if (payload.iat < changedAtSeconds) {
        return next(new ApiError(401, 'Password was recently changed. Please log in again.'));
      }
    }

    req.user = {
      id: user._id.toString(),
      email: user.email,
      role: user.role,
      fullName: user.fullName,
    };

    return next();
  } catch (err) {
    return next(err);
  }
};

const authorize = (...allowedRoles) => (req, _res, next) => {
  if (!req.user) {
    return next(new ApiError(401, 'Authentication required'));
  }

  if (!allowedRoles.includes(req.user.role)) {
    return next(new ApiError(403, 'Insufficient permissions for this resource'));
  }

  return next();
};

const optionalAuthenticate = async (req, _res, next) => {
  const token = extractBearerToken(req);
  if (!token) {
    return next();
  }
  return authenticate(req, _res, next);
};

module.exports = {
  authenticate,
  optionalAuthenticate,
  authorize,
};
