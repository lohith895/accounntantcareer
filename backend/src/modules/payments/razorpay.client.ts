import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export const RAZORPAY_CLIENT = Symbol('RAZORPAY_CLIENT');

export interface RazorpayOrderResponse {
  id: string;
  amount: number;
  currency: string;
  receipt: string;
  status: string;
}

export interface RazorpayPaymentResponse {
  id: string;
  order_id: string;
  amount: number;
  currency: string;
  status: string;
}

export interface RazorpayClient {
  createOrder(
    amountPaise: number,
    currency: string,
    receipt: string,
  ): Promise<RazorpayOrderResponse>;
  fetchPayment(paymentId: string): Promise<RazorpayPaymentResponse>;
}

@Injectable()
export class HttpRazorpayClient implements RazorpayClient {
  constructor(private readonly configService: ConfigService) {}

  async createOrder(
    amountPaise: number,
    currency: string,
    receipt: string,
  ): Promise<RazorpayOrderResponse> {
    const keyId = this.configService.getOrThrow<string>('RAZORPAY_KEY_ID');
    const keySecret = this.configService.getOrThrow<string>('RAZORPAY_KEY_SECRET');
    const auth = Buffer.from(`${keyId}:${keySecret}`).toString('base64');

    const res = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${auth}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ amount: amountPaise, currency, receipt }),
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Razorpay createOrder failed: ${res.status} ${errText}`);
    }

    return (await res.json()) as RazorpayOrderResponse;
  }

  async fetchPayment(paymentId: string): Promise<RazorpayPaymentResponse> {
    const keyId = this.configService.getOrThrow<string>('RAZORPAY_KEY_ID');
    const keySecret = this.configService.getOrThrow<string>('RAZORPAY_KEY_SECRET');
    const auth = Buffer.from(`${keyId}:${keySecret}`).toString('base64');

    const res = await fetch(`https://api.razorpay.com/v1/payments/${paymentId}`, {
      method: 'GET',
      headers: { Authorization: `Basic ${auth}` },
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Razorpay fetchPayment failed: ${res.status} ${errText}`);
    }

    return (await res.json()) as RazorpayPaymentResponse;
  }
}
