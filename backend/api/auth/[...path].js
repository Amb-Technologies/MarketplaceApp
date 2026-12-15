// Explicit Vercel catch-all for nested authentication endpoints.
// Vercel's top-level API catch-all handles one-segment paths in this deployment;
// this route ensures /api/auth/* and deeper auth paths reach the Express app.
import app from '../../index.js';

export default app;
