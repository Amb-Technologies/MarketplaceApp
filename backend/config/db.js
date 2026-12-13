import mongoose from 'mongoose';

const connectDB = async () => {
  const mongoUri = process.env.MONGODB_URI || process.env.MONGO_URI;
  const dbName = process.env.MONGODB_DATABASE || 'marketplaceapp';

  if (!mongoUri) {
    console.error('MongoDB connection failed: set MONGODB_URI in the backend environment.');
    process.exit(1);
  }

  try {
    const conn = await mongoose.connect(mongoUri, {
      dbName,
      serverSelectionTimeoutMS: 10000,
    });

    console.log(`MongoDB connected: ${conn.connection.host}/${dbName}`);
  } catch (error) {
    // Avoid logging the connection string or credentials.
    console.error(`MongoDB connection failed: ${error.name || 'ConnectionError'}`);
    process.exit(1);
  }
};

export default connectDB;
