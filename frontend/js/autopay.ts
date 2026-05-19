import { WalletManager } from "./wallet";

export class AutoPayRetryEngine {
  private walletManager: WalletManager;
  private apiBaseUrl: string;

  constructor(apiBaseUrl: string) {
    this.walletManager = new WalletManager();
    this.apiBaseUrl = apiBaseUrl;
  }

  async executeRequest(endpoint: string, payload: any): Promise<any> {
    const token = localStorage.getItem("omnigate_token");
    
    // 1. Fire API request
    let response = await fetch(`${this.apiBaseUrl}${endpoint}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${token}`
      },
      body: JSON.stringify(payload)
    });

    // 2. If HTTP 402 Payment Required
    if (response.status === 402) {
      const paymentDetails = await response.json();
      
      // Call Shield Check
      const shieldCheck = await fetch(`${this.apiBaseUrl}/shield/check`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify({
          requestedPrice: paymentDetails.price,
          apiName: paymentDetails.apiName,
          taskType: payload.taskType
        })
      });

      const shieldData = await shieldCheck.json();

      // 3. If Blocked
      if (!shieldData.allowed) {
        throw new Error(`Blocked by Budget Shield: ${shieldData.reason}`);
      }

      // 4. If Approved, connect MetaMask and sign proof
      await this.walletManager.connect();
      const paymentProof = await this.walletManager.signPaymentProof(
        shieldData.finalPrice, 
        shieldData.apiWalletAddress
      );

      // 5. Retry Request with Payment Proof
      response = await fetch(`${this.apiBaseUrl}${endpoint}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`,
          "X-Payment-Proof": JSON.stringify(paymentProof),
          "X-Wallet-Address": paymentProof.payer
        },
        body: JSON.stringify(payload)
      });
      
      if (!response.ok) {
         throw new Error("Retry failed after payment proof submission.");
      }
    }

    return response.json();
  }
}
