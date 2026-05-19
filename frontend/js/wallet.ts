import { BrowserProvider, Contract, parseUnits } from "ethers";

const ERC20_ABI = [
  "function transfer(address to, uint amount) returns (bool)",
  "function balanceOf(address account) view returns (uint256)",
  "function approve(address spender, uint256 amount) returns (bool)",
  "function allowance(address owner, address spender) view returns (uint256)",
  "event Transfer(address indexed from, address indexed to, uint256 value)"
];

const SEPOLIA_CHAIN_ID = 11155111;
const USDC_CONTRACT = process.env.ERC20_CONTRACT_ADDRESS || "0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238";

export class WalletManager {
  private provider: BrowserProvider | null = null;
  private signer: any = null;

  async connect(): Promise<string> {
    if (!(window as any).ethereum) {
      throw new Error("MetaMask not installed");
    }

    this.provider = new BrowserProvider((window as any).ethereum);
    
    // Switch to Sepolia
    try {
      await (window as any).ethereum.request({
        method: "wallet_switchEthereumChain",
        params: [{ chainId: "0xaa36a7" }], // Sepolia chain ID in hex
      });
    } catch (switchError: any) {
      throw new Error("Please switch to the Sepolia testnet");
    }

    await this.provider.send("eth_requestAccounts", []);
    this.signer = await this.provider.getSigner();
    const address = await this.signer.getAddress();
    
    localStorage.setItem("omnigate_wallet", address);
    return address;
  }

  async getBalance(address: string): Promise<string> {
    if (!this.provider) throw new Error("Wallet not connected");
    const contract = new Contract(USDC_CONTRACT, ERC20_ABI, this.provider);
    const balance = await contract.balanceOf(address);
    return balance.toString(); // Return as string to handle BigInt
  }

  async signPaymentProof(amount: number, recipient: string): Promise<any> {
    if (!this.signer) throw new Error("Wallet not connected");

    const amountInWei = parseUnits(amount.toString(), 6); // USDC has 6 decimals
    const address = await this.signer.getAddress();
    
    const message = JSON.stringify({
      payer: address,
      recipient,
      amount: amount.toString(),
      token: "USDC",
      tokenContract: USDC_CONTRACT,
      chainId: SEPOLIA_CHAIN_ID,
      timestamp: Date.now()
    });

    const signature = await this.signer.signMessage(message);

    return {
      payer: address,
      recipient,
      amount: amount.toString(),
      token: "USDC",
      tokenContract: USDC_CONTRACT,
      chainId: SEPOLIA_CHAIN_ID,
      timestamp: Date.now(),
      signature
    };
  }
}
