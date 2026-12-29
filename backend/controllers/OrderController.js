import Order         from '../models/Order.js';
import Product       from '../models/Product.js';
import ProductReview from '../models/ProductReview.js';
import Seller from '../models/Seller.js';


const DELIVERY_METHODS = {
  courier: 'courier',
  dispatch_rider: 'dispatchRider',
  physical_pickup: 'pickup',
  doorstep_delivery: 'doorstep',
};

async function validateDeliverySelections(items, requested = []) {
  const selections = Array.isArray(requested) ? requested : [];
  const shopNames = [...new Set(items.map(item => String(item.seller || '').trim()).filter(Boolean))];
  const resolved = [];
  for (const shopName of shopNames) {
    const seller = await Seller.findOne({ $or: [
      { $expr: { $eq: [{ $toLower: '$shopName' }, shopName.toLowerCase()] } },
      { shops: { $regex: new RegExp('^' + shopName.replace(/[.*+?^${}()|[\\]\\]/g, '\\\\const seller = await Seller.findOne({ $expr: { $eq: [{ $toLower: '$shopName' }, shopName.toLowerCase()] } });') + '
    if (!seller) continue; // Legacy in-house products do not have seller delivery settings.
    if (!seller.shopProfiles?.length) {
      const names = seller.shops?.length ? seller.shops : [seller.shopName];
      seller.shopProfiles = names.map(name => ({
        name,
        slug: `${String(name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48)}-${String(seller._id).slice(-6)}`,
      }));
      await seller.save();
    }
    const choice = selections.find(item => String(item.shopName || '').toLowerCase() === shopName.toLowerCase());
    if (!choice) throw new Error(`Choose a delivery method for ${shopName}.`);
    const config = seller.shopProfiles.find(item => item.name.toLowerCase() === shopName.toLowerCase())?.deliveryOptions;
    const key = DELIVERY_METHODS[choice.method];
    if (!key || !config?.[key]?.enabled) throw new Error(`That delivery method is not available from ${shopName}.`);
    const preferredDate = new Date(choice.preferredDate);
    if (!choice.preferredDate || Number.isNaN(preferredDate.getTime()) || preferredDate < new Date(new Date().toDateString())) {
      throw new Error(`Choose a valid delivery or pickup date for ${shopName}.`);
    }
    resolved.push({ shopName, method: choice.method, fee: Number(config[key].fee || 0), preferredDate });
  }
  return resolved;
}

// POST /api/orders
export const placeOrder = async (req, res) => {
  const reservedStock = [];
  try {
    const userId = req.user.id;
    const { items, shippingAddress, paymentMethod, additionalInfo, deliveryType, deliverySelections } = req.body;

    if (!Array.isArray(items) || items.length === 0 || items.length > 50)
      return res.status(400).json({ success: false, message: 'Order must contain between 1 and 50 items' });

    const trustedItems = [];
    for (const item of items) {
      const qty = Number(item.qty);
      if (!Number.isInteger(qty) || qty < 1 || qty > 1000)
        return res.status(400).json({ success: false, message: 'Invalid item quantity' });
      const product = await Product.findById(item.productId);
      if (!product || !product.published)
        return res.status(404).json({ success: false, message: 'Product unavailable' });
      if (product.stockCount < qty)
        return res.status(400).json({ success: false, message: `Insufficient stock for "${product.title}". Available: ${product.stockCount}` });
      trustedItems.push({
        productId: product._id,
        name: product.title,
        image: product.image || '',
        price: product.price,
        originalPrice: product.price,
        qty,
        selectedVariant: typeof item.selectedVariant === 'string' ? item.selectedVariant.slice(0, 200) : '',
        seller: product.seller || '',
        brand: product.brand || '',
        category: product.category || '',
      });
    }

    // Conditional updates prevent stock from becoming negative under concurrent checkouts.
    for (const item of trustedItems) {
      const updated = await Product.findOneAndUpdate(
        { _id: item.productId, stockCount: { $gte: item.qty }, published: true },
        { $inc: { stockCount: -item.qty } },
        { new: true }
      );
      if (!updated) {
        for (const reserved of reservedStock) await Product.findByIdAndUpdate(reserved.productId, { $inc: { stockCount: reserved.qty } });
        reservedStock.length = 0;
        return res.status(409).json({ success: false, message: 'Stock changed during checkout. Please review your cart.' });
      }
      reservedStock.push(item);
    }

    const resolvedDeliveries = await validateDeliverySelections(trustedItems, deliverySelections);
    const deliveryTotal = resolvedDeliveries.reduce((sum, item) => sum + item.fee, 0);
    const totalAmount = trustedItems.reduce((sum, item) => sum + item.price * item.qty, 0) + deliveryTotal;
    const safeAddress = shippingAddress && typeof shippingAddress === 'object' ? {
      name: String(shippingAddress.name || '').slice(0, 120),
      email: String(shippingAddress.email || '').slice(0, 160),
      phone: String(shippingAddress.phone || '').slice(0, 40),
      address: String(shippingAddress.address || '').slice(0, 500),
      city: String(shippingAddress.city || '').slice(0, 100),
      state: String(shippingAddress.state || '').slice(0, 100),
      country: String(shippingAddress.country || '').slice(0, 100),
      postal_code: String(shippingAddress.postal_code || '').slice(0, 30),
    } : {};

    const order = await Order.create({
      userId,
      items: trustedItems,
      totalAmount,
      status: 'pending',
      paymentStatus: 'unpaid',
      shippingAddress: safeAddress,
      paymentMethod: ['cash_on_delivery'].includes(paymentMethod) ? paymentMethod : 'cash_on_delivery',
      additionalInfo:  typeof additionalInfo === 'string' ? additionalInfo.slice(0, 1000) : '',
      deliveryType:    ['home_delivery', 'pickup_point'].includes(deliveryType) ? deliveryType : 'home_delivery',
      deliverySelections: resolvedDeliveries,
    });

    res.status(201).json({ success: true, data: order });
  } catch (err) {
    for (const reserved of reservedStock) {
      try { await Product.findByIdAndUpdate(reserved.productId, { $inc: { stockCount: reserved.qty } }); }
      catch (rollbackError) { console.error('Stock rollback failed:', rollbackError); }
    }
    if (/Choose a delivery method|not available from|valid delivery or pickup date/.test(err.message || '')) return res.status(400).json({ success: false, message: err.message });
    console.error('placeOrder error:', err);
    res.status(500).json({ success: false, message: 'Unable to place order' });
  }
};


// POST /api/orders/guest — public guest checkout
export const placeGuestOrder = async (req, res) => {
  const reservedStock = [];
  try {
    const { items, shippingAddress, paymentMethod, additionalInfo, deliveryType, deliverySelections } = req.body;
    if (!Array.isArray(items) || items.length === 0 || items.length > 50) {
      return res.status(400).json({ success: false, message: 'Order must contain between 1 and 50 items' });
    }

    const address = shippingAddress && typeof shippingAddress === 'object' ? shippingAddress : {};
    const guest = {
      name: String(address.name || '').trim().slice(0, 120),
      email: String(address.email || '').trim().toLowerCase().slice(0, 160),
      phone: String(address.phone || '').trim().slice(0, 40),
      address: String(address.address || '').trim().slice(0, 500),
      city: String(address.city || '').trim().slice(0, 100),
      state: String(address.state || '').trim().slice(0, 100),
      country: String(address.country || '').trim().slice(0, 100),
      postal_code: String(address.postal_code || '').trim().slice(0, 30),
    };
    if (!guest.name || !guest.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(guest.email) ||
        !guest.phone || !guest.address || !guest.country) {
      return res.status(400).json({ success: false, message: 'Please provide your name, a valid email, phone, delivery address and country.' });
    }
    if (paymentMethod && paymentMethod !== 'cash_on_delivery') {
      return res.status(400).json({ success: false, message: 'Cash on delivery is the only available payment method.' });
    }

    const trustedItems = [];
    for (const item of items) {
      const qty = Number(item.qty);
      if (!Number.isInteger(qty) || qty < 1 || qty > 1000) {
        return res.status(400).json({ success: false, message: 'Invalid item quantity' });
      }
      const product = await Product.findById(item.productId);
      if (!product || !product.published) {
        return res.status(404).json({ success: false, message: 'Product unavailable' });
      }
      if (product.stockCount < qty) {
        return res.status(400).json({ success: false, message: `Insufficient stock for "${product.title}". Available: ${product.stockCount}` });
      }
      trustedItems.push({
        productId: product._id, name: product.title, image: product.image || '',
        price: product.price, originalPrice: product.price, qty,
        selectedVariant: typeof item.selectedVariant === 'string' ? item.selectedVariant.slice(0, 200) : '',
        seller: product.seller || '', brand: product.brand || '', category: product.category || '',
      });
    }

    for (const item of trustedItems) {
      const updated = await Product.findOneAndUpdate(
        { _id: item.productId, stockCount: { $gte: item.qty }, published: true },
        { $inc: { stockCount: -item.qty } }, { new: true }
      );
      if (!updated) {
        for (const reserved of reservedStock) {
          await Product.findByIdAndUpdate(reserved.productId, { $inc: { stockCount: reserved.qty } });
        }
        reservedStock.length = 0;
        return res.status(409).json({ success: false, message: 'Stock changed during checkout. Please review your cart.' });
      }
      reservedStock.push(item);
    }

    const resolvedDeliveries = await validateDeliverySelections(trustedItems, deliverySelections);
    const deliveryTotal = resolvedDeliveries.reduce((sum, item) => sum + item.fee, 0);
    const totalAmount = trustedItems.reduce((sum, item) => sum + item.price * item.qty, 0) + deliveryTotal;
    const order = await Order.create({
      items: trustedItems, totalAmount, status: 'pending', paymentStatus: 'unpaid',
      shippingAddress: guest, paymentMethod: 'cash_on_delivery',
      additionalInfo: typeof additionalInfo === 'string' ? additionalInfo.slice(0, 1000) : '',
      deliveryType: ['home_delivery', 'pickup_point'].includes(deliveryType) ? deliveryType : 'home_delivery',
      deliverySelections: resolvedDeliveries,
    });
    return res.status(201).json({ success: true, data: order, guest: true });
  } catch (err) {
    for (const reserved of reservedStock) {
      try { await Product.findByIdAndUpdate(reserved.productId, { $inc: { stockCount: reserved.qty } }); }
      catch (rollbackError) { console.error('Guest stock rollback failed:', rollbackError); }
    }
    if (/Choose a delivery method|not available from|valid delivery or pickup date/.test(err.message || '')) return res.status(400).json({ success: false, message: err.message });
    console.error('placeGuestOrder error:', err);
    return res.status(500).json({ success: false, message: 'Unable to place order' });
  }
};


// GET /api/orders/my-orders  (user)
export const getUserOrders = async (req, res) => {
  try {
    const userId = req.user.id;
    const orders = await Order.find({ userId }).sort({ createdAt: -1 });

    // Get all reviews by this user to compute reviewed flags
    const reviews = await ProductReview.find({ userId });
    // Map: `${orderId}__${productId}` => true
    const reviewedSet = new Set(reviews.map(r => `${r.orderId}__${r.productId}`));

    const enriched = orders.map(order => {
      const obj = order.toObject();
      obj.items = obj.items.map(item => ({
        ...item,
        reviewed: reviewedSet.has(`${order._id}__${item.productId}`),
      }));
      return obj;
    });

    const pending   = orders.filter(o => o.status === 'pending').length;
    const confirmed = orders.filter(o => o.status === 'confirmed').length;
    const delivered = orders.filter(o => o.status === 'delivered').length;

    res.json({
      success: true,
      data: {
        orders: enriched,
        counts: { total: orders.length, pending, confirmed, delivered },
      },
    });
  } catch (err) {
    console.error('API operation failed:', err);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};


// GET /api/orders/my-orders/:id  (user — single order detail)
export const getUserOrder = async (req, res) => {
  try {
    const userId = req.user.id;
    const order  = await Order.findOne({ _id: req.params.id, userId })
      .populate('userId', 'fullName email phone');
    if (!order)
      return res.status(404).json({ success: false, message: 'Order not found' });

    // Enrich items with reviewed flag
    const reviews = await ProductReview.find({ orderId: order._id, userId });
    const reviewedProductIds = new Set(reviews.map(r => r.productId.toString()));

    const obj = order.toObject();
    obj.items = obj.items.map(item => ({
      ...item,
      reviewed: reviewedProductIds.has(item.productId.toString()),
    }));

    res.json({ success: true, data: obj });
  } catch (err) {
    console.error('API operation failed:', err);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};


// POST /api/orders/:id/cancel  (user)
export const cancelUserOrder = async (req, res) => {
  try {
    const userId = req.user.id;
    const order  = await Order.findOne({ _id: req.params.id, userId });
    if (!order)
      return res.status(404).json({ success: false, message: 'Order not found' });
    if (order.status !== 'pending')
      return res.status(400).json({ success: false, message: 'Only pending orders can be cancelled' });

    // Restore stock
    for (const item of order.items) {
      await Product.findByIdAndUpdate(item.productId, { $inc: { stockCount: item.qty } });
    }

    await Order.findByIdAndDelete(order._id);
    res.json({ success: true, message: 'Order cancelled successfully' });
  } catch (err) {
    console.error('API operation failed:', err);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};


// POST /api/orders/:id/reorder  (user)
export const reorderItems = async (req, res) => {
  try {
    const userId = req.user.id;
    const original = await Order.findOne({ _id: req.params.id, userId });
    if (!original)
      return res.status(404).json({ success: false, message: 'Order not found' });

    // Validate stock for all items
    for (const item of original.items) {
      const product = await Product.findById(item.productId);
      if (!product)
        return res.status(404).json({ success: false, message: `Product not found: ${item.name}` });
      if (product.stockCount < item.qty)
        return res.status(400).json({ success: false, message: `Insufficient stock for "${item.name}"` });
    }

    // Deduct stock
    for (const item of original.items) {
      await Product.findByIdAndUpdate(item.productId, { $inc: { stockCount: -item.qty } });
    }

    const totalAmount = original.items.reduce((sum, i) => sum + i.price * i.qty, 0);

    const newOrder = await Order.create({
      userId,
      items:           original.items,
      totalAmount,
      status:          'pending',
      paymentStatus:   'unpaid',
      shippingAddress: original.shippingAddress,
      paymentMethod:   original.paymentMethod,
      additionalInfo:  original.additionalInfo,
      deliveryType:    original.deliveryType,
    });

    res.status(201).json({ success: true, data: newOrder });
  } catch (err) {
    console.error('API operation failed:', err);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};


// GET /api/orders/seller  (seller)
export const getSellerOrders = async (req, res) => {
  try {
    const sellerName = req.user.shopName || req.user.fullName || req.user.email;
    const orders = await Order.find({ 'items.seller': sellerName }).sort({ createdAt: -1 });
    const filtered = orders.map(o => {
      const sellerItems = o.items.filter(i => i.seller === sellerName);
      const sellerTotal = sellerItems.reduce((sum, i) => sum + i.price * i.qty, 0);
      return {
        ...o.toObject(),
        items: sellerItems,
        totalAmount: sellerTotal,
        paymentStatus: o.paymentStatus || 'unpaid',
      };
    });
    res.json({ success: true, data: filtered });
  } catch (err) {
    console.error('API operation failed:', err);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};


// PATCH /api/orders/:id/status  (seller)
export const updateOrderStatus = async (req, res) => {
  try {
    const sellerName = req.user.shopName || req.user.fullName || req.user.email;
    const { status }  = req.body;

    const allowed = ['confirmed', 'delivered'];
    if (!allowed.includes(status))
      return res.status(400).json({ success: false, message: 'Invalid status' });

    const order = await Order.findById(req.params.id);
    if (!order)
      return res.status(404).json({ success: false, message: 'Order not found' });

    const hasSellersItem = order.items.some(i => i.seller === sellerName);
    if (!hasSellersItem)
      return res.status(403).json({ success: false, message: 'Not authorized' });

    const flow = ['pending', 'confirmed', 'delivered'];
    const currentIdx = flow.indexOf(order.status);
    const newIdx     = flow.indexOf(status);
    if (newIdx !== currentIdx + 1)
      return res.status(400).json({ success: false, message: `Cannot move from "${order.status}" to "${status}"` });

    order.status = status;
    await order.save();
    res.json({ success: true, data: order });
  } catch (err) {
    console.error('API operation failed:', err);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};


// GET /api/orders/admin/all  (admin)
export const adminGetAllOrders = async (req, res) => {
  try {
    const orders = await Order.find().sort({ createdAt: -1 }).populate('userId', 'fullName email');

    const enriched = await Promise.all(orders.map(async (order) => {
      const obj = order.toObject();
      const itemsWithRefund = await Promise.all(obj.items.map(async (item) => {
        const product = await Product.findById(item.productId).select('refundable').lean();
        return { ...item, refundable: product ? product.refundable : false };
      }));
      const refundable = itemsWithRefund.some(i => i.refundable);
      return { ...obj, items: itemsWithRefund, refundable, paymentStatus: obj.paymentStatus || 'unpaid' };
    }));

    res.json({ success: true, data: enriched });
  } catch (err) {
    console.error('API operation failed:', err);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};


// GET /api/orders/admin/:id  (admin — single order)
export const adminGetOrder = async (req, res) => {
  try {
    const order = await Order.findById(req.params.id).populate('userId', 'fullName email phone');
    if (!order)
      return res.status(404).json({ success: false, message: 'Order not found' });

    const obj = order.toObject();
    const itemsEnriched = await Promise.all(obj.items.map(async (item) => {
      const product = await Product.findById(item.productId).select('refundable seller').lean();
      return {
        ...item,
        refundable: product ? product.refundable : false,
        sellerName: product ? (product.seller || '') : '',
      };
    }));

    res.json({ success: true, data: { ...obj, items: itemsEnriched } });
  } catch (err) {
    console.error('API operation failed:', err);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};


// PATCH /api/orders/admin/:id/status  (admin — update delivery status)
export const adminUpdateOrderStatus = async (req, res) => {
  try {
    const { status } = req.body;
    const allowed = ['pending', 'confirmed', 'delivered'];
    if (!allowed.includes(status))
      return res.status(400).json({ success: false, message: 'Invalid status' });

    const order = await Order.findByIdAndUpdate(req.params.id, { status }, { new: true });
    if (!order)
      return res.status(404).json({ success: false, message: 'Order not found' });

    res.json({ success: true, data: order });
  } catch (err) {
    console.error('API operation failed:', err);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};


// PATCH /api/orders/admin/:id/payment  (admin — update payment status)
export const adminUpdatePaymentStatus = async (req, res) => {
  try {
    const { paymentStatus } = req.body;
    const allowed = ['unpaid', 'paid'];
    if (!allowed.includes(paymentStatus))
      return res.status(400).json({ success: false, message: 'Invalid payment status' });

    const order = await Order.findByIdAndUpdate(req.params.id, { paymentStatus }, { new: true });
    if (!order)
      return res.status(404).json({ success: false, message: 'Order not found' });

    res.json({ success: true, data: order });
  } catch (err) {
    console.error('API operation failed:', err);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};


// DELETE /api/orders/admin/:id  (admin — delete a single order)
export const adminDeleteOrder = async (req, res) => {
  try {
    const order = await Order.findByIdAndDelete(req.params.id);
    if (!order)
      return res.status(404).json({ success: false, message: 'Order not found' });

    res.json({ success: true, message: 'Order deleted successfully' });
  } catch (err) {
    console.error('API operation failed:', err);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};


// DELETE /api/orders/:id/seller-delete  (seller — delete own items from an order)
export const sellerDeleteOrder = async (req, res) => {
  try {
    const sellerName = req.user.shopName || req.user.fullName || req.user.email;
    const order = await Order.findById(req.params.id);
    if (!order)
      return res.status(404).json({ success: false, message: 'Order not found' });

    const hasSellersItem = order.items.some(i => i.seller === sellerName);
    if (!hasSellersItem)
      return res.status(403).json({ success: false, message: 'Not authorized' });

    const remainingItems = order.items.filter(i => i.seller !== sellerName);
    if (remainingItems.length === 0) {
      await Order.findByIdAndDelete(order._id);
    } else {
      order.items = remainingItems;
      order.totalAmount = remainingItems.reduce((sum, i) => sum + i.price * i.qty, 0);
      await order.save();
    }

    res.json({ success: true, message: 'Order deleted successfully' });
  } catch (err) {
    console.error('API operation failed:', err);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};


// DELETE /api/orders/seller/bulk-delete  (seller — delete own items from multiple orders)
export const sellerBulkDeleteOrders = async (req, res) => {
  try {
    const sellerName = req.user.shopName || req.user.fullName || req.user.email;
    const { ids } = req.body;
    if (!ids || !Array.isArray(ids) || ids.length === 0)
      return res.status(400).json({ success: false, message: 'No order ids provided' });

    const orders = await Order.find({ _id: { $in: ids } });
    for (const order of orders) {
      const remainingItems = order.items.filter(i => i.seller !== sellerName);
      if (remainingItems.length === 0) {
        await Order.findByIdAndDelete(order._id);
      } else if (remainingItems.length !== order.items.length) {
        order.items = remainingItems;
        order.totalAmount = remainingItems.reduce((sum, i) => sum + i.price * i.qty, 0);
        await order.save();
      }
    }

    res.json({ success: true, message: 'Orders deleted successfully' });
  } catch (err) {
    console.error('API operation failed:', err);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};


// POST /api/orders/admin/bulk-delete  (admin — delete multiple orders)
export const adminBulkDeleteOrders = async (req, res) => {
  try {
    const { ids } = req.body;
    if (!ids || !Array.isArray(ids) || ids.length === 0)
      return res.status(400).json({ success: false, message: 'No order ids provided' });

    await Order.deleteMany({ _id: { $in: ids } });
    res.json({ success: true, message: 'Orders deleted successfully' });
  } catch (err) {
    console.error('API operation failed:', err);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};, 'i') } },
      { 'shopProfiles.name': { $regex: new RegExp('^' + shopName.replace(/[.*+?^${}()|[\\]\\]/g, '\\\\const seller = await Seller.findOne({ $expr: { $eq: [{ $toLower: '$shopName' }, shopName.toLowerCase()] } });') + '
    if (!seller) continue; // Legacy in-house products do not have seller delivery settings.
    if (!seller.shopProfiles?.length) {
      const names = seller.shops?.length ? seller.shops : [seller.shopName];
      seller.shopProfiles = names.map(name => ({
        name,
        slug: `${String(name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48)}-${String(seller._id).slice(-6)}`,
      }));
      await seller.save();
    }
    const choice = selections.find(item => String(item.shopName || '').toLowerCase() === shopName.toLowerCase());
    if (!choice) throw new Error(`Choose a delivery method for ${shopName}.`);
    const config = seller.shopProfiles.find(item => item.name.toLowerCase() === shopName.toLowerCase())?.deliveryOptions;
    const key = DELIVERY_METHODS[choice.method];
    if (!key || !config?.[key]?.enabled) throw new Error(`That delivery method is not available from ${shopName}.`);
    const preferredDate = new Date(choice.preferredDate);
    if (!choice.preferredDate || Number.isNaN(preferredDate.getTime()) || preferredDate < new Date(new Date().toDateString())) {
      throw new Error(`Choose a valid delivery or pickup date for ${shopName}.`);
    }
    resolved.push({ shopName, method: choice.method, fee: Number(config[key].fee || 0), preferredDate });
  }
  return resolved;
}

// POST /api/orders
export const placeOrder = async (req, res) => {
  const reservedStock = [];
  try {
    const userId = req.user.id;
    const { items, shippingAddress, paymentMethod, additionalInfo, deliveryType, deliverySelections } = req.body;

    if (!Array.isArray(items) || items.length === 0 || items.length > 50)
      return res.status(400).json({ success: false, message: 'Order must contain between 1 and 50 items' });

    const trustedItems = [];
    for (const item of items) {
      const qty = Number(item.qty);
      if (!Number.isInteger(qty) || qty < 1 || qty > 1000)
        return res.status(400).json({ success: false, message: 'Invalid item quantity' });
      const product = await Product.findById(item.productId);
      if (!product || !product.published)
        return res.status(404).json({ success: false, message: 'Product unavailable' });
      if (product.stockCount < qty)
        return res.status(400).json({ success: false, message: `Insufficient stock for "${product.title}". Available: ${product.stockCount}` });
      trustedItems.push({
        productId: product._id,
        name: product.title,
        image: product.image || '',
        price: product.price,
        originalPrice: product.price,
        qty,
        selectedVariant: typeof item.selectedVariant === 'string' ? item.selectedVariant.slice(0, 200) : '',
        seller: product.seller || '',
        brand: product.brand || '',
        category: product.category || '',
      });
    }

    // Conditional updates prevent stock from becoming negative under concurrent checkouts.
    for (const item of trustedItems) {
      const updated = await Product.findOneAndUpdate(
        { _id: item.productId, stockCount: { $gte: item.qty }, published: true },
        { $inc: { stockCount: -item.qty } },
        { new: true }
      );
      if (!updated) {
        for (const reserved of reservedStock) await Product.findByIdAndUpdate(reserved.productId, { $inc: { stockCount: reserved.qty } });
        reservedStock.length = 0;
        return res.status(409).json({ success: false, message: 'Stock changed during checkout. Please review your cart.' });
      }
      reservedStock.push(item);
    }

    const resolvedDeliveries = await validateDeliverySelections(trustedItems, deliverySelections);
    const deliveryTotal = resolvedDeliveries.reduce((sum, item) => sum + item.fee, 0);
    const totalAmount = trustedItems.reduce((sum, item) => sum + item.price * item.qty, 0) + deliveryTotal;
    const safeAddress = shippingAddress && typeof shippingAddress === 'object' ? {
      name: String(shippingAddress.name || '').slice(0, 120),
      email: String(shippingAddress.email || '').slice(0, 160),
      phone: String(shippingAddress.phone || '').slice(0, 40),
      address: String(shippingAddress.address || '').slice(0, 500),
      city: String(shippingAddress.city || '').slice(0, 100),
      state: String(shippingAddress.state || '').slice(0, 100),
      country: String(shippingAddress.country || '').slice(0, 100),
      postal_code: String(shippingAddress.postal_code || '').slice(0, 30),
    } : {};

    const order = await Order.create({
      userId,
      items: trustedItems,
      totalAmount,
      status: 'pending',
      paymentStatus: 'unpaid',
      shippingAddress: safeAddress,
      paymentMethod: ['cash_on_delivery'].includes(paymentMethod) ? paymentMethod : 'cash_on_delivery',
      additionalInfo:  typeof additionalInfo === 'string' ? additionalInfo.slice(0, 1000) : '',
      deliveryType:    ['home_delivery', 'pickup_point'].includes(deliveryType) ? deliveryType : 'home_delivery',
      deliverySelections: resolvedDeliveries,
    });

    res.status(201).json({ success: true, data: order });
  } catch (err) {
    for (const reserved of reservedStock) {
      try { await Product.findByIdAndUpdate(reserved.productId, { $inc: { stockCount: reserved.qty } }); }
      catch (rollbackError) { console.error('Stock rollback failed:', rollbackError); }
    }
    console.error('placeOrder error:', err);
    res.status(500).json({ success: false, message: 'Unable to place order' });
  }
};


// POST /api/orders/guest — public guest checkout
export const placeGuestOrder = async (req, res) => {
  const reservedStock = [];
  try {
    const { items, shippingAddress, paymentMethod, additionalInfo, deliveryType, deliverySelections } = req.body;
    if (!Array.isArray(items) || items.length === 0 || items.length > 50) {
      return res.status(400).json({ success: false, message: 'Order must contain between 1 and 50 items' });
    }

    const address = shippingAddress && typeof shippingAddress === 'object' ? shippingAddress : {};
    const guest = {
      name: String(address.name || '').trim().slice(0, 120),
      email: String(address.email || '').trim().toLowerCase().slice(0, 160),
      phone: String(address.phone || '').trim().slice(0, 40),
      address: String(address.address || '').trim().slice(0, 500),
      city: String(address.city || '').trim().slice(0, 100),
      state: String(address.state || '').trim().slice(0, 100),
      country: String(address.country || '').trim().slice(0, 100),
      postal_code: String(address.postal_code || '').trim().slice(0, 30),
    };
    if (!guest.name || !guest.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(guest.email) ||
        !guest.phone || !guest.address || !guest.country) {
      return res.status(400).json({ success: false, message: 'Please provide your name, a valid email, phone, delivery address and country.' });
    }
    if (paymentMethod && paymentMethod !== 'cash_on_delivery') {
      return res.status(400).json({ success: false, message: 'Cash on delivery is the only available payment method.' });
    }

    const trustedItems = [];
    for (const item of items) {
      const qty = Number(item.qty);
      if (!Number.isInteger(qty) || qty < 1 || qty > 1000) {
        return res.status(400).json({ success: false, message: 'Invalid item quantity' });
      }
      const product = await Product.findById(item.productId);
      if (!product || !product.published) {
        return res.status(404).json({ success: false, message: 'Product unavailable' });
      }
      if (product.stockCount < qty) {
        return res.status(400).json({ success: false, message: `Insufficient stock for "${product.title}". Available: ${product.stockCount}` });
      }
      trustedItems.push({
        productId: product._id, name: product.title, image: product.image || '',
        price: product.price, originalPrice: product.price, qty,
        selectedVariant: typeof item.selectedVariant === 'string' ? item.selectedVariant.slice(0, 200) : '',
        seller: product.seller || '', brand: product.brand || '', category: product.category || '',
      });
    }

    for (const item of trustedItems) {
      const updated = await Product.findOneAndUpdate(
        { _id: item.productId, stockCount: { $gte: item.qty }, published: true },
        { $inc: { stockCount: -item.qty } }, { new: true }
      );
      if (!updated) {
        for (const reserved of reservedStock) {
          await Product.findByIdAndUpdate(reserved.productId, { $inc: { stockCount: reserved.qty } });
        }
        reservedStock.length = 0;
        return res.status(409).json({ success: false, message: 'Stock changed during checkout. Please review your cart.' });
      }
      reservedStock.push(item);
    }

    const resolvedDeliveries = await validateDeliverySelections(trustedItems, deliverySelections);
    const deliveryTotal = resolvedDeliveries.reduce((sum, item) => sum + item.fee, 0);
    const totalAmount = trustedItems.reduce((sum, item) => sum + item.price * item.qty, 0) + deliveryTotal;
    const order = await Order.create({
      items: trustedItems, totalAmount, status: 'pending', paymentStatus: 'unpaid',
      shippingAddress: guest, paymentMethod: 'cash_on_delivery',
      additionalInfo: typeof additionalInfo === 'string' ? additionalInfo.slice(0, 1000) : '',
      deliveryType: ['home_delivery', 'pickup_point'].includes(deliveryType) ? deliveryType : 'home_delivery',
      deliverySelections: resolvedDeliveries,
    });
    return res.status(201).json({ success: true, data: order, guest: true });
  } catch (err) {
    for (const reserved of reservedStock) {
      try { await Product.findByIdAndUpdate(reserved.productId, { $inc: { stockCount: reserved.qty } }); }
      catch (rollbackError) { console.error('Guest stock rollback failed:', rollbackError); }
    }
    console.error('placeGuestOrder error:', err);
    return res.status(500).json({ success: false, message: 'Unable to place order' });
  }
};


// GET /api/orders/my-orders  (user)
export const getUserOrders = async (req, res) => {
  try {
    const userId = req.user.id;
    const orders = await Order.find({ userId }).sort({ createdAt: -1 });

    // Get all reviews by this user to compute reviewed flags
    const reviews = await ProductReview.find({ userId });
    // Map: `${orderId}__${productId}` => true
    const reviewedSet = new Set(reviews.map(r => `${r.orderId}__${r.productId}`));

    const enriched = orders.map(order => {
      const obj = order.toObject();
      obj.items = obj.items.map(item => ({
        ...item,
        reviewed: reviewedSet.has(`${order._id}__${item.productId}`),
      }));
      return obj;
    });

    const pending   = orders.filter(o => o.status === 'pending').length;
    const confirmed = orders.filter(o => o.status === 'confirmed').length;
    const delivered = orders.filter(o => o.status === 'delivered').length;

    res.json({
      success: true,
      data: {
        orders: enriched,
        counts: { total: orders.length, pending, confirmed, delivered },
      },
    });
  } catch (err) {
    console.error('API operation failed:', err);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};


// GET /api/orders/my-orders/:id  (user — single order detail)
export const getUserOrder = async (req, res) => {
  try {
    const userId = req.user.id;
    const order  = await Order.findOne({ _id: req.params.id, userId })
      .populate('userId', 'fullName email phone');
    if (!order)
      return res.status(404).json({ success: false, message: 'Order not found' });

    // Enrich items with reviewed flag
    const reviews = await ProductReview.find({ orderId: order._id, userId });
    const reviewedProductIds = new Set(reviews.map(r => r.productId.toString()));

    const obj = order.toObject();
    obj.items = obj.items.map(item => ({
      ...item,
      reviewed: reviewedProductIds.has(item.productId.toString()),
    }));

    res.json({ success: true, data: obj });
  } catch (err) {
    console.error('API operation failed:', err);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};


// POST /api/orders/:id/cancel  (user)
export const cancelUserOrder = async (req, res) => {
  try {
    const userId = req.user.id;
    const order  = await Order.findOne({ _id: req.params.id, userId });
    if (!order)
      return res.status(404).json({ success: false, message: 'Order not found' });
    if (order.status !== 'pending')
      return res.status(400).json({ success: false, message: 'Only pending orders can be cancelled' });

    // Restore stock
    for (const item of order.items) {
      await Product.findByIdAndUpdate(item.productId, { $inc: { stockCount: item.qty } });
    }

    await Order.findByIdAndDelete(order._id);
    res.json({ success: true, message: 'Order cancelled successfully' });
  } catch (err) {
    console.error('API operation failed:', err);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};


// POST /api/orders/:id/reorder  (user)
export const reorderItems = async (req, res) => {
  try {
    const userId = req.user.id;
    const original = await Order.findOne({ _id: req.params.id, userId });
    if (!original)
      return res.status(404).json({ success: false, message: 'Order not found' });

    // Validate stock for all items
    for (const item of original.items) {
      const product = await Product.findById(item.productId);
      if (!product)
        return res.status(404).json({ success: false, message: `Product not found: ${item.name}` });
      if (product.stockCount < item.qty)
        return res.status(400).json({ success: false, message: `Insufficient stock for "${item.name}"` });
    }

    // Deduct stock
    for (const item of original.items) {
      await Product.findByIdAndUpdate(item.productId, { $inc: { stockCount: -item.qty } });
    }

    const totalAmount = original.items.reduce((sum, i) => sum + i.price * i.qty, 0);

    const newOrder = await Order.create({
      userId,
      items:           original.items,
      totalAmount,
      status:          'pending',
      paymentStatus:   'unpaid',
      shippingAddress: original.shippingAddress,
      paymentMethod:   original.paymentMethod,
      additionalInfo:  original.additionalInfo,
      deliveryType:    original.deliveryType,
    });

    res.status(201).json({ success: true, data: newOrder });
  } catch (err) {
    console.error('API operation failed:', err);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};


// GET /api/orders/seller  (seller)
export const getSellerOrders = async (req, res) => {
  try {
    const sellerName = req.user.shopName || req.user.fullName || req.user.email;
    const orders = await Order.find({ 'items.seller': sellerName }).sort({ createdAt: -1 });
    const filtered = orders.map(o => {
      const sellerItems = o.items.filter(i => i.seller === sellerName);
      const sellerTotal = sellerItems.reduce((sum, i) => sum + i.price * i.qty, 0);
      return {
        ...o.toObject(),
        items: sellerItems,
        totalAmount: sellerTotal,
        paymentStatus: o.paymentStatus || 'unpaid',
      };
    });
    res.json({ success: true, data: filtered });
  } catch (err) {
    console.error('API operation failed:', err);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};


// PATCH /api/orders/:id/status  (seller)
export const updateOrderStatus = async (req, res) => {
  try {
    const sellerName = req.user.shopName || req.user.fullName || req.user.email;
    const { status }  = req.body;

    const allowed = ['confirmed', 'delivered'];
    if (!allowed.includes(status))
      return res.status(400).json({ success: false, message: 'Invalid status' });

    const order = await Order.findById(req.params.id);
    if (!order)
      return res.status(404).json({ success: false, message: 'Order not found' });

    const hasSellersItem = order.items.some(i => i.seller === sellerName);
    if (!hasSellersItem)
      return res.status(403).json({ success: false, message: 'Not authorized' });

    const flow = ['pending', 'confirmed', 'delivered'];
    const currentIdx = flow.indexOf(order.status);
    const newIdx     = flow.indexOf(status);
    if (newIdx !== currentIdx + 1)
      return res.status(400).json({ success: false, message: `Cannot move from "${order.status}" to "${status}"` });

    order.status = status;
    await order.save();
    res.json({ success: true, data: order });
  } catch (err) {
    console.error('API operation failed:', err);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};


// GET /api/orders/admin/all  (admin)
export const adminGetAllOrders = async (req, res) => {
  try {
    const orders = await Order.find().sort({ createdAt: -1 }).populate('userId', 'fullName email');

    const enriched = await Promise.all(orders.map(async (order) => {
      const obj = order.toObject();
      const itemsWithRefund = await Promise.all(obj.items.map(async (item) => {
        const product = await Product.findById(item.productId).select('refundable').lean();
        return { ...item, refundable: product ? product.refundable : false };
      }));
      const refundable = itemsWithRefund.some(i => i.refundable);
      return { ...obj, items: itemsWithRefund, refundable, paymentStatus: obj.paymentStatus || 'unpaid' };
    }));

    res.json({ success: true, data: enriched });
  } catch (err) {
    console.error('API operation failed:', err);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};


// GET /api/orders/admin/:id  (admin — single order)
export const adminGetOrder = async (req, res) => {
  try {
    const order = await Order.findById(req.params.id).populate('userId', 'fullName email phone');
    if (!order)
      return res.status(404).json({ success: false, message: 'Order not found' });

    const obj = order.toObject();
    const itemsEnriched = await Promise.all(obj.items.map(async (item) => {
      const product = await Product.findById(item.productId).select('refundable seller').lean();
      return {
        ...item,
        refundable: product ? product.refundable : false,
        sellerName: product ? (product.seller || '') : '',
      };
    }));

    res.json({ success: true, data: { ...obj, items: itemsEnriched } });
  } catch (err) {
    console.error('API operation failed:', err);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};


// PATCH /api/orders/admin/:id/status  (admin — update delivery status)
export const adminUpdateOrderStatus = async (req, res) => {
  try {
    const { status } = req.body;
    const allowed = ['pending', 'confirmed', 'delivered'];
    if (!allowed.includes(status))
      return res.status(400).json({ success: false, message: 'Invalid status' });

    const order = await Order.findByIdAndUpdate(req.params.id, { status }, { new: true });
    if (!order)
      return res.status(404).json({ success: false, message: 'Order not found' });

    res.json({ success: true, data: order });
  } catch (err) {
    console.error('API operation failed:', err);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};


// PATCH /api/orders/admin/:id/payment  (admin — update payment status)
export const adminUpdatePaymentStatus = async (req, res) => {
  try {
    const { paymentStatus } = req.body;
    const allowed = ['unpaid', 'paid'];
    if (!allowed.includes(paymentStatus))
      return res.status(400).json({ success: false, message: 'Invalid payment status' });

    const order = await Order.findByIdAndUpdate(req.params.id, { paymentStatus }, { new: true });
    if (!order)
      return res.status(404).json({ success: false, message: 'Order not found' });

    res.json({ success: true, data: order });
  } catch (err) {
    console.error('API operation failed:', err);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};


// DELETE /api/orders/admin/:id  (admin — delete a single order)
export const adminDeleteOrder = async (req, res) => {
  try {
    const order = await Order.findByIdAndDelete(req.params.id);
    if (!order)
      return res.status(404).json({ success: false, message: 'Order not found' });

    res.json({ success: true, message: 'Order deleted successfully' });
  } catch (err) {
    console.error('API operation failed:', err);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};


// DELETE /api/orders/:id/seller-delete  (seller — delete own items from an order)
export const sellerDeleteOrder = async (req, res) => {
  try {
    const sellerName = req.user.shopName || req.user.fullName || req.user.email;
    const order = await Order.findById(req.params.id);
    if (!order)
      return res.status(404).json({ success: false, message: 'Order not found' });

    const hasSellersItem = order.items.some(i => i.seller === sellerName);
    if (!hasSellersItem)
      return res.status(403).json({ success: false, message: 'Not authorized' });

    const remainingItems = order.items.filter(i => i.seller !== sellerName);
    if (remainingItems.length === 0) {
      await Order.findByIdAndDelete(order._id);
    } else {
      order.items = remainingItems;
      order.totalAmount = remainingItems.reduce((sum, i) => sum + i.price * i.qty, 0);
      await order.save();
    }

    res.json({ success: true, message: 'Order deleted successfully' });
  } catch (err) {
    console.error('API operation failed:', err);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};


// DELETE /api/orders/seller/bulk-delete  (seller — delete own items from multiple orders)
export const sellerBulkDeleteOrders = async (req, res) => {
  try {
    const sellerName = req.user.shopName || req.user.fullName || req.user.email;
    const { ids } = req.body;
    if (!ids || !Array.isArray(ids) || ids.length === 0)
      return res.status(400).json({ success: false, message: 'No order ids provided' });

    const orders = await Order.find({ _id: { $in: ids } });
    for (const order of orders) {
      const remainingItems = order.items.filter(i => i.seller !== sellerName);
      if (remainingItems.length === 0) {
        await Order.findByIdAndDelete(order._id);
      } else if (remainingItems.length !== order.items.length) {
        order.items = remainingItems;
        order.totalAmount = remainingItems.reduce((sum, i) => sum + i.price * i.qty, 0);
        await order.save();
      }
    }

    res.json({ success: true, message: 'Orders deleted successfully' });
  } catch (err) {
    console.error('API operation failed:', err);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};


// POST /api/orders/admin/bulk-delete  (admin — delete multiple orders)
export const adminBulkDeleteOrders = async (req, res) => {
  try {
    const { ids } = req.body;
    if (!ids || !Array.isArray(ids) || ids.length === 0)
      return res.status(400).json({ success: false, message: 'No order ids provided' });

    await Order.deleteMany({ _id: { $in: ids } });
    res.json({ success: true, message: 'Orders deleted successfully' });
  } catch (err) {
    console.error('API operation failed:', err);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};, 'i') } },
    ] });
    if (!seller) continue; // Legacy in-house products do not have seller delivery settings.
    if (!seller.shopProfiles?.length) {
      const names = seller.shops?.length ? seller.shops : [seller.shopName];
      seller.shopProfiles = names.map(name => ({
        name,
        slug: `${String(name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48)}-${String(seller._id).slice(-6)}`,
      }));
      await seller.save();
    }
    const choice = selections.find(item => String(item.shopName || '').toLowerCase() === shopName.toLowerCase());
    if (!choice) throw new Error(`Choose a delivery method for ${shopName}.`);
    const config = seller.shopProfiles.find(item => item.name.toLowerCase() === shopName.toLowerCase())?.deliveryOptions;
    const key = DELIVERY_METHODS[choice.method];
    if (!key || !config?.[key]?.enabled) throw new Error(`That delivery method is not available from ${shopName}.`);
    const preferredDate = new Date(choice.preferredDate);
    if (!choice.preferredDate || Number.isNaN(preferredDate.getTime()) || preferredDate < new Date(new Date().toDateString())) {
      throw new Error(`Choose a valid delivery or pickup date for ${shopName}.`);
    }
    resolved.push({ shopName, method: choice.method, fee: Number(config[key].fee || 0), preferredDate });
  }
  return resolved;
}

// POST /api/orders
export const placeOrder = async (req, res) => {
  const reservedStock = [];
  try {
    const userId = req.user.id;
    const { items, shippingAddress, paymentMethod, additionalInfo, deliveryType, deliverySelections } = req.body;

    if (!Array.isArray(items) || items.length === 0 || items.length > 50)
      return res.status(400).json({ success: false, message: 'Order must contain between 1 and 50 items' });

    const trustedItems = [];
    for (const item of items) {
      const qty = Number(item.qty);
      if (!Number.isInteger(qty) || qty < 1 || qty > 1000)
        return res.status(400).json({ success: false, message: 'Invalid item quantity' });
      const product = await Product.findById(item.productId);
      if (!product || !product.published)
        return res.status(404).json({ success: false, message: 'Product unavailable' });
      if (product.stockCount < qty)
        return res.status(400).json({ success: false, message: `Insufficient stock for "${product.title}". Available: ${product.stockCount}` });
      trustedItems.push({
        productId: product._id,
        name: product.title,
        image: product.image || '',
        price: product.price,
        originalPrice: product.price,
        qty,
        selectedVariant: typeof item.selectedVariant === 'string' ? item.selectedVariant.slice(0, 200) : '',
        seller: product.seller || '',
        brand: product.brand || '',
        category: product.category || '',
      });
    }

    // Conditional updates prevent stock from becoming negative under concurrent checkouts.
    for (const item of trustedItems) {
      const updated = await Product.findOneAndUpdate(
        { _id: item.productId, stockCount: { $gte: item.qty }, published: true },
        { $inc: { stockCount: -item.qty } },
        { new: true }
      );
      if (!updated) {
        for (const reserved of reservedStock) await Product.findByIdAndUpdate(reserved.productId, { $inc: { stockCount: reserved.qty } });
        reservedStock.length = 0;
        return res.status(409).json({ success: false, message: 'Stock changed during checkout. Please review your cart.' });
      }
      reservedStock.push(item);
    }

    const resolvedDeliveries = await validateDeliverySelections(trustedItems, deliverySelections);
    const deliveryTotal = resolvedDeliveries.reduce((sum, item) => sum + item.fee, 0);
    const totalAmount = trustedItems.reduce((sum, item) => sum + item.price * item.qty, 0) + deliveryTotal;
    const safeAddress = shippingAddress && typeof shippingAddress === 'object' ? {
      name: String(shippingAddress.name || '').slice(0, 120),
      email: String(shippingAddress.email || '').slice(0, 160),
      phone: String(shippingAddress.phone || '').slice(0, 40),
      address: String(shippingAddress.address || '').slice(0, 500),
      city: String(shippingAddress.city || '').slice(0, 100),
      state: String(shippingAddress.state || '').slice(0, 100),
      country: String(shippingAddress.country || '').slice(0, 100),
      postal_code: String(shippingAddress.postal_code || '').slice(0, 30),
    } : {};

    const order = await Order.create({
      userId,
      items: trustedItems,
      totalAmount,
      status: 'pending',
      paymentStatus: 'unpaid',
      shippingAddress: safeAddress,
      paymentMethod: ['cash_on_delivery'].includes(paymentMethod) ? paymentMethod : 'cash_on_delivery',
      additionalInfo:  typeof additionalInfo === 'string' ? additionalInfo.slice(0, 1000) : '',
      deliveryType:    ['home_delivery', 'pickup_point'].includes(deliveryType) ? deliveryType : 'home_delivery',
      deliverySelections: resolvedDeliveries,
    });

    res.status(201).json({ success: true, data: order });
  } catch (err) {
    for (const reserved of reservedStock) {
      try { await Product.findByIdAndUpdate(reserved.productId, { $inc: { stockCount: reserved.qty } }); }
      catch (rollbackError) { console.error('Stock rollback failed:', rollbackError); }
    }
    console.error('placeOrder error:', err);
    res.status(500).json({ success: false, message: 'Unable to place order' });
  }
};


// POST /api/orders/guest — public guest checkout
export const placeGuestOrder = async (req, res) => {
  const reservedStock = [];
  try {
    const { items, shippingAddress, paymentMethod, additionalInfo, deliveryType, deliverySelections } = req.body;
    if (!Array.isArray(items) || items.length === 0 || items.length > 50) {
      return res.status(400).json({ success: false, message: 'Order must contain between 1 and 50 items' });
    }

    const address = shippingAddress && typeof shippingAddress === 'object' ? shippingAddress : {};
    const guest = {
      name: String(address.name || '').trim().slice(0, 120),
      email: String(address.email || '').trim().toLowerCase().slice(0, 160),
      phone: String(address.phone || '').trim().slice(0, 40),
      address: String(address.address || '').trim().slice(0, 500),
      city: String(address.city || '').trim().slice(0, 100),
      state: String(address.state || '').trim().slice(0, 100),
      country: String(address.country || '').trim().slice(0, 100),
      postal_code: String(address.postal_code || '').trim().slice(0, 30),
    };
    if (!guest.name || !guest.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(guest.email) ||
        !guest.phone || !guest.address || !guest.country) {
      return res.status(400).json({ success: false, message: 'Please provide your name, a valid email, phone, delivery address and country.' });
    }
    if (paymentMethod && paymentMethod !== 'cash_on_delivery') {
      return res.status(400).json({ success: false, message: 'Cash on delivery is the only available payment method.' });
    }

    const trustedItems = [];
    for (const item of items) {
      const qty = Number(item.qty);
      if (!Number.isInteger(qty) || qty < 1 || qty > 1000) {
        return res.status(400).json({ success: false, message: 'Invalid item quantity' });
      }
      const product = await Product.findById(item.productId);
      if (!product || !product.published) {
        return res.status(404).json({ success: false, message: 'Product unavailable' });
      }
      if (product.stockCount < qty) {
        return res.status(400).json({ success: false, message: `Insufficient stock for "${product.title}". Available: ${product.stockCount}` });
      }
      trustedItems.push({
        productId: product._id, name: product.title, image: product.image || '',
        price: product.price, originalPrice: product.price, qty,
        selectedVariant: typeof item.selectedVariant === 'string' ? item.selectedVariant.slice(0, 200) : '',
        seller: product.seller || '', brand: product.brand || '', category: product.category || '',
      });
    }

    for (const item of trustedItems) {
      const updated = await Product.findOneAndUpdate(
        { _id: item.productId, stockCount: { $gte: item.qty }, published: true },
        { $inc: { stockCount: -item.qty } }, { new: true }
      );
      if (!updated) {
        for (const reserved of reservedStock) {
          await Product.findByIdAndUpdate(reserved.productId, { $inc: { stockCount: reserved.qty } });
        }
        reservedStock.length = 0;
        return res.status(409).json({ success: false, message: 'Stock changed during checkout. Please review your cart.' });
      }
      reservedStock.push(item);
    }

    const resolvedDeliveries = await validateDeliverySelections(trustedItems, deliverySelections);
    const deliveryTotal = resolvedDeliveries.reduce((sum, item) => sum + item.fee, 0);
    const totalAmount = trustedItems.reduce((sum, item) => sum + item.price * item.qty, 0) + deliveryTotal;
    const order = await Order.create({
      items: trustedItems, totalAmount, status: 'pending', paymentStatus: 'unpaid',
      shippingAddress: guest, paymentMethod: 'cash_on_delivery',
      additionalInfo: typeof additionalInfo === 'string' ? additionalInfo.slice(0, 1000) : '',
      deliveryType: ['home_delivery', 'pickup_point'].includes(deliveryType) ? deliveryType : 'home_delivery',
      deliverySelections: resolvedDeliveries,
    });
    return res.status(201).json({ success: true, data: order, guest: true });
  } catch (err) {
    for (const reserved of reservedStock) {
      try { await Product.findByIdAndUpdate(reserved.productId, { $inc: { stockCount: reserved.qty } }); }
      catch (rollbackError) { console.error('Guest stock rollback failed:', rollbackError); }
    }
    console.error('placeGuestOrder error:', err);
    return res.status(500).json({ success: false, message: 'Unable to place order' });
  }
};


// GET /api/orders/my-orders  (user)
export const getUserOrders = async (req, res) => {
  try {
    const userId = req.user.id;
    const orders = await Order.find({ userId }).sort({ createdAt: -1 });

    // Get all reviews by this user to compute reviewed flags
    const reviews = await ProductReview.find({ userId });
    // Map: `${orderId}__${productId}` => true
    const reviewedSet = new Set(reviews.map(r => `${r.orderId}__${r.productId}`));

    const enriched = orders.map(order => {
      const obj = order.toObject();
      obj.items = obj.items.map(item => ({
        ...item,
        reviewed: reviewedSet.has(`${order._id}__${item.productId}`),
      }));
      return obj;
    });

    const pending   = orders.filter(o => o.status === 'pending').length;
    const confirmed = orders.filter(o => o.status === 'confirmed').length;
    const delivered = orders.filter(o => o.status === 'delivered').length;

    res.json({
      success: true,
      data: {
        orders: enriched,
        counts: { total: orders.length, pending, confirmed, delivered },
      },
    });
  } catch (err) {
    console.error('API operation failed:', err);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};


// GET /api/orders/my-orders/:id  (user — single order detail)
export const getUserOrder = async (req, res) => {
  try {
    const userId = req.user.id;
    const order  = await Order.findOne({ _id: req.params.id, userId })
      .populate('userId', 'fullName email phone');
    if (!order)
      return res.status(404).json({ success: false, message: 'Order not found' });

    // Enrich items with reviewed flag
    const reviews = await ProductReview.find({ orderId: order._id, userId });
    const reviewedProductIds = new Set(reviews.map(r => r.productId.toString()));

    const obj = order.toObject();
    obj.items = obj.items.map(item => ({
      ...item,
      reviewed: reviewedProductIds.has(item.productId.toString()),
    }));

    res.json({ success: true, data: obj });
  } catch (err) {
    console.error('API operation failed:', err);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};


// POST /api/orders/:id/cancel  (user)
export const cancelUserOrder = async (req, res) => {
  try {
    const userId = req.user.id;
    const order  = await Order.findOne({ _id: req.params.id, userId });
    if (!order)
      return res.status(404).json({ success: false, message: 'Order not found' });
    if (order.status !== 'pending')
      return res.status(400).json({ success: false, message: 'Only pending orders can be cancelled' });

    // Restore stock
    for (const item of order.items) {
      await Product.findByIdAndUpdate(item.productId, { $inc: { stockCount: item.qty } });
    }

    await Order.findByIdAndDelete(order._id);
    res.json({ success: true, message: 'Order cancelled successfully' });
  } catch (err) {
    console.error('API operation failed:', err);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};


// POST /api/orders/:id/reorder  (user)
export const reorderItems = async (req, res) => {
  try {
    const userId = req.user.id;
    const original = await Order.findOne({ _id: req.params.id, userId });
    if (!original)
      return res.status(404).json({ success: false, message: 'Order not found' });

    // Validate stock for all items
    for (const item of original.items) {
      const product = await Product.findById(item.productId);
      if (!product)
        return res.status(404).json({ success: false, message: `Product not found: ${item.name}` });
      if (product.stockCount < item.qty)
        return res.status(400).json({ success: false, message: `Insufficient stock for "${item.name}"` });
    }

    // Deduct stock
    for (const item of original.items) {
      await Product.findByIdAndUpdate(item.productId, { $inc: { stockCount: -item.qty } });
    }

    const totalAmount = original.items.reduce((sum, i) => sum + i.price * i.qty, 0);

    const newOrder = await Order.create({
      userId,
      items:           original.items,
      totalAmount,
      status:          'pending',
      paymentStatus:   'unpaid',
      shippingAddress: original.shippingAddress,
      paymentMethod:   original.paymentMethod,
      additionalInfo:  original.additionalInfo,
      deliveryType:    original.deliveryType,
    });

    res.status(201).json({ success: true, data: newOrder });
  } catch (err) {
    console.error('API operation failed:', err);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};


// GET /api/orders/seller  (seller)
export const getSellerOrders = async (req, res) => {
  try {
    const sellerName = req.user.shopName || req.user.fullName || req.user.email;
    const orders = await Order.find({ 'items.seller': sellerName }).sort({ createdAt: -1 });
    const filtered = orders.map(o => {
      const sellerItems = o.items.filter(i => i.seller === sellerName);
      const sellerTotal = sellerItems.reduce((sum, i) => sum + i.price * i.qty, 0);
      return {
        ...o.toObject(),
        items: sellerItems,
        totalAmount: sellerTotal,
        paymentStatus: o.paymentStatus || 'unpaid',
      };
    });
    res.json({ success: true, data: filtered });
  } catch (err) {
    console.error('API operation failed:', err);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};


// PATCH /api/orders/:id/status  (seller)
export const updateOrderStatus = async (req, res) => {
  try {
    const sellerName = req.user.shopName || req.user.fullName || req.user.email;
    const { status }  = req.body;

    const allowed = ['confirmed', 'delivered'];
    if (!allowed.includes(status))
      return res.status(400).json({ success: false, message: 'Invalid status' });

    const order = await Order.findById(req.params.id);
    if (!order)
      return res.status(404).json({ success: false, message: 'Order not found' });

    const hasSellersItem = order.items.some(i => i.seller === sellerName);
    if (!hasSellersItem)
      return res.status(403).json({ success: false, message: 'Not authorized' });

    const flow = ['pending', 'confirmed', 'delivered'];
    const currentIdx = flow.indexOf(order.status);
    const newIdx     = flow.indexOf(status);
    if (newIdx !== currentIdx + 1)
      return res.status(400).json({ success: false, message: `Cannot move from "${order.status}" to "${status}"` });

    order.status = status;
    await order.save();
    res.json({ success: true, data: order });
  } catch (err) {
    console.error('API operation failed:', err);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};


// GET /api/orders/admin/all  (admin)
export const adminGetAllOrders = async (req, res) => {
  try {
    const orders = await Order.find().sort({ createdAt: -1 }).populate('userId', 'fullName email');

    const enriched = await Promise.all(orders.map(async (order) => {
      const obj = order.toObject();
      const itemsWithRefund = await Promise.all(obj.items.map(async (item) => {
        const product = await Product.findById(item.productId).select('refundable').lean();
        return { ...item, refundable: product ? product.refundable : false };
      }));
      const refundable = itemsWithRefund.some(i => i.refundable);
      return { ...obj, items: itemsWithRefund, refundable, paymentStatus: obj.paymentStatus || 'unpaid' };
    }));

    res.json({ success: true, data: enriched });
  } catch (err) {
    console.error('API operation failed:', err);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};


// GET /api/orders/admin/:id  (admin — single order)
export const adminGetOrder = async (req, res) => {
  try {
    const order = await Order.findById(req.params.id).populate('userId', 'fullName email phone');
    if (!order)
      return res.status(404).json({ success: false, message: 'Order not found' });

    const obj = order.toObject();
    const itemsEnriched = await Promise.all(obj.items.map(async (item) => {
      const product = await Product.findById(item.productId).select('refundable seller').lean();
      return {
        ...item,
        refundable: product ? product.refundable : false,
        sellerName: product ? (product.seller || '') : '',
      };
    }));

    res.json({ success: true, data: { ...obj, items: itemsEnriched } });
  } catch (err) {
    console.error('API operation failed:', err);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};


// PATCH /api/orders/admin/:id/status  (admin — update delivery status)
export const adminUpdateOrderStatus = async (req, res) => {
  try {
    const { status } = req.body;
    const allowed = ['pending', 'confirmed', 'delivered'];
    if (!allowed.includes(status))
      return res.status(400).json({ success: false, message: 'Invalid status' });

    const order = await Order.findByIdAndUpdate(req.params.id, { status }, { new: true });
    if (!order)
      return res.status(404).json({ success: false, message: 'Order not found' });

    res.json({ success: true, data: order });
  } catch (err) {
    console.error('API operation failed:', err);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};


// PATCH /api/orders/admin/:id/payment  (admin — update payment status)
export const adminUpdatePaymentStatus = async (req, res) => {
  try {
    const { paymentStatus } = req.body;
    const allowed = ['unpaid', 'paid'];
    if (!allowed.includes(paymentStatus))
      return res.status(400).json({ success: false, message: 'Invalid payment status' });

    const order = await Order.findByIdAndUpdate(req.params.id, { paymentStatus }, { new: true });
    if (!order)
      return res.status(404).json({ success: false, message: 'Order not found' });

    res.json({ success: true, data: order });
  } catch (err) {
    console.error('API operation failed:', err);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};


// DELETE /api/orders/admin/:id  (admin — delete a single order)
export const adminDeleteOrder = async (req, res) => {
  try {
    const order = await Order.findByIdAndDelete(req.params.id);
    if (!order)
      return res.status(404).json({ success: false, message: 'Order not found' });

    res.json({ success: true, message: 'Order deleted successfully' });
  } catch (err) {
    console.error('API operation failed:', err);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};


// DELETE /api/orders/:id/seller-delete  (seller — delete own items from an order)
export const sellerDeleteOrder = async (req, res) => {
  try {
    const sellerName = req.user.shopName || req.user.fullName || req.user.email;
    const order = await Order.findById(req.params.id);
    if (!order)
      return res.status(404).json({ success: false, message: 'Order not found' });

    const hasSellersItem = order.items.some(i => i.seller === sellerName);
    if (!hasSellersItem)
      return res.status(403).json({ success: false, message: 'Not authorized' });

    const remainingItems = order.items.filter(i => i.seller !== sellerName);
    if (remainingItems.length === 0) {
      await Order.findByIdAndDelete(order._id);
    } else {
      order.items = remainingItems;
      order.totalAmount = remainingItems.reduce((sum, i) => sum + i.price * i.qty, 0);
      await order.save();
    }

    res.json({ success: true, message: 'Order deleted successfully' });
  } catch (err) {
    console.error('API operation failed:', err);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};


// DELETE /api/orders/seller/bulk-delete  (seller — delete own items from multiple orders)
export const sellerBulkDeleteOrders = async (req, res) => {
  try {
    const sellerName = req.user.shopName || req.user.fullName || req.user.email;
    const { ids } = req.body;
    if (!ids || !Array.isArray(ids) || ids.length === 0)
      return res.status(400).json({ success: false, message: 'No order ids provided' });

    const orders = await Order.find({ _id: { $in: ids } });
    for (const order of orders) {
      const remainingItems = order.items.filter(i => i.seller !== sellerName);
      if (remainingItems.length === 0) {
        await Order.findByIdAndDelete(order._id);
      } else if (remainingItems.length !== order.items.length) {
        order.items = remainingItems;
        order.totalAmount = remainingItems.reduce((sum, i) => sum + i.price * i.qty, 0);
        await order.save();
      }
    }

    res.json({ success: true, message: 'Orders deleted successfully' });
  } catch (err) {
    console.error('API operation failed:', err);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};


// POST /api/orders/admin/bulk-delete  (admin — delete multiple orders)
export const adminBulkDeleteOrders = async (req, res) => {
  try {
    const { ids } = req.body;
    if (!ids || !Array.isArray(ids) || ids.length === 0)
      return res.status(400).json({ success: false, message: 'No order ids provided' });

    await Order.deleteMany({ _id: { $in: ids } });
    res.json({ success: true, message: 'Orders deleted successfully' });
  } catch (err) {
    console.error('API operation failed:', err);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};