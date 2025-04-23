const { ethers } = require("hardhat");

async function main() {
  // Get the contract factories
  const PropertyRegistry = await ethers.getContractFactory("PropertyRegistry");

  // Deploy PropertyRegistry
  console.log("Deploying PropertyRegistry contract...");
  const propertyRegistry = await PropertyRegistry.deploy();
  await propertyRegistry.deployed();

  console.log("PropertyRegistry deployed to:", propertyRegistry.address);

  // You can also create an initial fractional property if desired
  console.log("All contracts deployed successfully!");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
