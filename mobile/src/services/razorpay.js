export async function openNativeRazorpay({
  keyId,
  orderId,
  amountPaise,
  description = 'Paddeli Tree Service',
  customerName = '',
  customerPhone = '',
  customerEmail = '',
}) {
  let RazorpayCheckout;
  try {
    RazorpayCheckout = require('react-native-razorpay').default;
  } catch {
    throw new Error(
      'Native Razorpay module is unavailable in Expo Go. Build the preview APK via EAS Build to use native Razorpay UPI/Card checkout.'
    );
  }

  if (!RazorpayCheckout || typeof RazorpayCheckout.open !== 'function') {
    throw new Error(
      'Native Razorpay SDK is not linked in this runtime. Use the compiled Android APK to complete live payments.'
    );
  }

  const options = {
    description,
    image: 'https://paddeli.com/logo.png',
    currency: 'INR',
    key: keyId,
    amount: String(amountPaise),
    order_id: orderId,
    name: 'Paddeli',
    prefill: {
      email: customerEmail || '',
      contact: customerPhone ? String(customerPhone).replace(/\D/g, '').slice(-10) : '',
      name: customerName || '',
    },
    theme: { color: '#0D9488' },
  };

  const result = await RazorpayCheckout.open(options);
  return {
    razorpay_payment_id: result.razorpay_payment_id,
    razorpay_order_id: result.razorpay_order_id || orderId,
    razorpay_signature: result.razorpay_signature,
    payment_method: 'Razorpay Online',
  };
}
