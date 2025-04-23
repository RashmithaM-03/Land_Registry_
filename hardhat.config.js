require("@nomiclabs/hardhat-waffle");
require("dotenv").config();

// This is a sample hardhat configuration with Sepolia network
// You should get your API key for Infura/Alchemy and private key to deploy contracts

module.exports = {
  solidity: "0.8.4",
  networks: {
    sepolia: {
      url: `https://sepolia.infura.io/v3/${process.env.INFURA_API_KEY}`,
      accounts: [`0x${process.env.PRIVATE_KEY}`],
      chainId: 11155111,
      gasPrice: 20000000000,
    },
    hardhat: {
      chainId: 31337,
    },
  },
  paths: {
    artifacts: "./src/artifacts",
  },
  solidity: {
    version: "0.8.4",
    settings: {
      optimizer: {
        enabled: true,
        runs: 200,
      },
    },
  },
};
