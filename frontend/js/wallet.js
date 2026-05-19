// Wallet Manager utilizing ethers.js via CDN (loaded in the pages)
const ERC20_ABI = [
  "function transfer(address to, uint amount) returns (bool)",
  "function balanceOf(address account) view returns (uint256)",
  "function approve(address spender, uint256 amount) returns (bool)",
  "function allowance(address owner, address spender) view returns (uint256)",
  "event Transfer(address indexed from, address indexed to, uint256 value)"
];

const SEPOLIA_CHAIN_ID = 11155111;
const USDC_CONTRACT = "0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238"; // Sepolia USDC

class WalletManager {
  constructor() {
    this.provider = null;
    this.signer = null;
  }

  async connect() {
    if (!window.ethereum) {
      throw new Error("MetaMask not installed");
    }

    // ethers should be available globally via CDN
    this.provider = new ethers.BrowserProvider(window.ethereum);
    
    try {
      await window.ethereum.request({
        method: "wallet_switchEthereumChain",
        params: [{ chainId: "0xaa36a7" }], // Sepolia chain ID in hex
      });
    } catch (switchError) {
      // If chain hasn't been added
      if (switchError.code === 4902) {
        await window.ethereum.request({
          method: "wallet_addEthereumChain",
          params: [{
            chainId: "0xaa36a7",
            chainName: "Sepolia Test Network",
            rpcUrls: ["https://sepolia.infura.io/v3/"],
            nativeCurrency: { name: "Sepolia Ether", symbol: "ETH", decimals: 18 },
            blockExplorerUrls: ["https://sepolia.etherscan.io"]
          }]
        });
      } else {
        throw new Error("Please switch to the Sepolia testnet");
      }
    }

    await this.provider.send("eth_requestAccounts", []);
    this.signer = await this.provider.getSigner();
    const address = await this.signer.getAddress();
    
    localStorage.setItem("omnigate_wallet", address);
    return address;
  }

  async getBalance(address) {
    if (!this.provider) throw new Error("Wallet not connected");
    const contract = new ethers.Contract(USDC_CONTRACT, ERC20_ABI, this.provider);
    const balance = await contract.balanceOf(address);
    return ethers.formatUnits(balance, 6); // USDC has 6 decimals
  }

  async signPaymentProof(amount, recipient) {
    if (!this.signer) throw new Error("Wallet not connected");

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

// Export to window for access in vanilla HTML script tags
window.WalletManager = WalletManager;
