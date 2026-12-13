import mongoose from 'mongoose';

const cache = globalThis.__vendoMongooseCache || {
  connection: null,
  promise: null,
};
globalThis.__vendoMongooseCache = cache;

const logMongoError = (error) => {
  // Never log the connection string or credentials.
  console.error('MongoDB connection details:', {
    name: error?.name || 'ConnectionError',
    code: error?.code ?? null,
    codeName: error?.codeName ?? null,
    message: error?.message || 'No error message supplied',
  });
};

const connectDB = async () => {
  const mongoUri = process.env.MONGODB_URI || process.env.MONGO_URI;
  const dbName = process.env.MONGODB_DATABASE || 'marketplaceapp';

  if (!mongoUri) {
    throw new Error('MONGODB_URI is not configured');
  }

  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  if (!cache.promise) {
    cache.promise = mongoose.connect(mongoUri, {
      dbName,
      serverSelectionTimeoutMS: 10000,
      maxPoolSize: 10,
      minPoolSize: 0,
    }).then((connection) => {
      cache.connection = connection;
      console.log(`MongoDB connected: ${connection.connection.host}/${dbName}`);
      return connection;
    }).catch((error) => {
      cache.promise = null;
      logMongoError(error);
      throw error;
    });
  }

  return cache.promise;
};

export default connectDB;
