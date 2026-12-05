// Blocks API requests from people who are not signed in.
module.exports = function requireAuth(req, res, next) {
  if (!req.session.userId) {
    return res.status(401).json({ error: 'Please sign in first' });
  }
  next();
};
