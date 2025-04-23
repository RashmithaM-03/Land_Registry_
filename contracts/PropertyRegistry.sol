import React, { useState, useEffect } from "react";
import { ethers } from "ethers";
import PropertyRegistry from "./contracts/PropertyRegistry.json";
import FractionalProperty from "./contracts/FractionalProperty.json";
import "./App.css";

function App() {
  const [account, setAccount] = useState("");
  const [provider, setProvider] = useState(null);
  const [signer, setSigner] = useState(null);
  const [propertyRegistryContract, setPropertyRegistryContract] =
    useState(null);
  const [fractionalProperties, setFractionalProperties] = useState([]);
  const [properties, setProperties] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [formData, setFormData] = useState({
    location: "",
    price: "",
    details: "",
    tokenURI: "",
  });
  const [fractionalFormData, setFractionalFormData] = useState({
    name: "",
    symbol: "",
    value: "",
    details: "",
    location: "",
    totalShares: "",
  });
  const [selectedProperty, setSelectedProperty] = useState(null);
  const [salePrice, setSalePrice] = useState("");
  const [shareAmount, setShareAmount] = useState("");

  const PROPERTY_REGISTRY_ADDRESS =
    "0xB3f6bDFDCED73ca2D1ccFA4BF980088BF2089c2f"; // Your deployed contract address

  useEffect(() => {
    const init = async () => {
      try {
        // Check if MetaMask is installed
        if (window.ethereum) {
          // Create provider and signer
          const web3Provider = new ethers.providers.Web3Provider(
            window.ethereum
          );
          setProvider(web3Provider);

          // Request account access
          await window.ethereum.request({ method: "eth_requestAccounts" });
          const accounts = await web3Provider.listAccounts();
          setAccount(accounts[0]);

          const web3Signer = web3Provider.getSigner();
          setSigner(web3Signer);

          // Create contract instance
          const registry = new ethers.Contract(
            PROPERTY_REGISTRY_ADDRESS,
            PropertyRegistry.abi,
            web3Signer
          );
          setPropertyRegistryContract(registry);

          // Load properties
          await loadProperties(registry);
          setIsLoading(false);
        } else {
          alert("Please install MetaMask to use this application");
          setIsLoading(false);
        }
      } catch (error) {
        console.error("Error initializing app:", error);
        setIsLoading(false);
      }
    };

    init();

    // Setup event listener for account changes
    if (window.ethereum) {
      window.ethereum.on("accountsChanged", (accounts) => {
        setAccount(accounts[0]);
      });
    }
  }, []);

  const loadProperties = async (contract) => {
    try {
      console.log("Starting to load properties...");
      
      // FIXED: In the contract you shared, there's no direct way to get the token count
      // We need to use events to determine how many properties exist
      
      // Get all PropertyRegistered events
      const filter = contract.filters.PropertyRegistered();
      const events = await contract.queryFilter(filter);
      
      console.log(`Found ${events.length} property events`);
      
      const loadedProperties = [];
      
      // Loop through events and get property details
      for (const event of events) {
        const tokenId = event.args.tokenId;
        
        try {
          // Check if this token still exists (hasn't been burned)
          try {
            // This will throw an error if the token doesn't exist
            await contract.ownerOf(tokenId);
            
            const propertyDetails = await contract.getPropertyDetails(tokenId);
            
            loadedProperties.push({
              id: tokenId.toString(),
              location: propertyDetails.location,
              price: ethers.utils.formatEther(propertyDetails.price),
              owner: propertyDetails.owner,
              isForSale: propertyDetails.isForSale,
              details: propertyDetails.propertyDetails,
            });
            
            console.log(`Loaded property #${tokenId}`);
          } catch (error) {
            console.log(`Token #${tokenId} no longer exists`);
          }
        } catch (err) {
          console.error(`Error loading property #${tokenId}:`, err);
        }
      }

      console.log("Loaded properties:", loadedProperties);
      setProperties(loadedProperties);
    } catch (error) {
      console.error("Error loading properties:", error);
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData({
      ...formData,
      [name]: value,
    });
  };

  const handleFractionalInputChange = (e) => {
    const { name, value } = e.target;
    setFractionalFormData({
      ...fractionalFormData,
      [name]: value,
    });
  };

  const registerProperty = async (e) => {
    e.preventDefault();

    try {
      setIsLoading(true);

      const price = ethers.utils.parseEther(formData.price);

      console.log("Registering property with details:", {
        location: formData.location,
        price: formData.price + " ETH",
        details: formData.details,
        tokenURI: formData.tokenURI
      });

      const tx = await propertyRegistryContract.registerProperty(
        formData.location,
        price,
        formData.details,
        formData.tokenURI
      );

      console.log("Transaction sent, waiting for confirmation:", tx.hash);
      const receipt = await tx.wait();
      console.log("Transaction confirmed", receipt);
      
      // Find the PropertyRegistered event in the receipt
      const event = receipt.events.find(e => e.event === "PropertyRegistered");
      if (event) {
        const tokenId = event.args.tokenId;
        console.log(`Property registered with token ID: ${tokenId}`);
      }

      // Reset form
      setFormData({
        location: "",
        price: "",
        details: "",
        tokenURI: "",
      });

      // Reload properties
      await loadProperties(propertyRegistryContract);
      alert("Property registered successfully!");
    } catch (error) {
      console.error("Error registering property:", error);
      alert("Failed to register property. See console for details.");
    } finally {
      setIsLoading(false);
    }
  };

  const createFractionalProperty = async (e) => {
    e.preventDefault();

    try {
      setIsLoading(true);

      // Deploy new FractionalProperty contract
      const FractionalPropertyFactory = new ethers.ContractFactory(
        FractionalProperty.abi,
        FractionalProperty.bytecode,
        signer
      );

      const value = ethers.utils.parseEther(fractionalFormData.value);
      const totalShares = ethers.BigNumber.from(fractionalFormData.totalShares);

      const fractionalContract = await FractionalPropertyFactory.deploy(
        fractionalFormData.name,
        fractionalFormData.symbol,
        value,
        fractionalFormData.details,
        fractionalFormData.location,
        totalShares
      );

      await fractionalContract.deployed();

      // Add to fractional properties list
      setFractionalProperties([
        ...fractionalProperties,
        {
          address: fractionalContract.address,
          name: fractionalFormData.name,
          symbol: fractionalFormData.symbol,
          value: fractionalFormData.value,
          details: fractionalFormData.details,
          location: fractionalFormData.location,
          totalShares: fractionalFormData.totalShares,
        },
      ]);

      // Reset form
      setFractionalFormData({
        name: "",
        symbol: "",
        value: "",
        details: "",
        location: "",
        totalShares: "",
      });

      alert(
        `Fractional property created successfully at address: ${fractionalContract.address}`
      );
    } catch (error) {
      console.error("Error creating fractional property:", error);
      alert("Failed to create fractional property. See console for details.");
    } finally {
      setIsLoading(false);
    }
  };

  const listPropertyForSale = async (e) => {
    e.preventDefault();

    try {
      if (!selectedProperty) {
        alert("Please select a property first");
        return;
      }

      setIsLoading(true);

      const price = ethers.utils.parseEther(salePrice);

      const tx = await propertyRegistryContract.listPropertyForSale(
        selectedProperty.id,
        price
      );

      await tx.wait();

      // Reload properties
      await loadProperties(propertyRegistryContract);

      // Reset
      setSelectedProperty(null);
      setSalePrice("");

      alert("Property listed for sale successfully!");
    } catch (error) {
      console.error("Error listing property for sale:", error);
      alert("Failed to list property for sale. See console for details.");
    } finally {
      setIsLoading(false);
    }
  };

  const buyProperty = async (propertyId, price) => {
    try {
      setIsLoading(true);

      const priceInWei = ethers.utils.parseEther(price);

      const tx = await propertyRegistryContract.buyProperty(propertyId, {
        value: priceInWei,
      });

      await tx.wait();

      // Reload properties
      await loadProperties(propertyRegistryContract);

      alert("Property purchased successfully!");
    } catch (error) {
      console.error("Error buying property:", error);
      alert("Failed to buy property. See console for details.");
    } finally {
      setIsLoading(false);
    }
  };

  const buyShares = async (fractionalProperty) => {
    try {
      if (!shareAmount || shareAmount <= 0) {
        alert("Please enter a valid share amount");
        return;
      }

      setIsLoading(true);

      const fractionalContract = new ethers.Contract(
        fractionalProperty.address,
        FractionalProperty.abi,
        signer
      );

      const sharePrice = ethers.utils
        .parseEther(fractionalProperty.value)
        .div(fractionalProperty.totalShares);
      const totalCost = sharePrice.mul(shareAmount);

      const tx = await fractionalContract.buyShares(shareAmount, {
        value: totalCost,
      });

      await tx.wait();

      setShareAmount("");
      alert("Shares purchased successfully!");
    } catch (error) {
      console.error("Error buying shares:", error);
      alert("Failed to buy shares. See console for details.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="App">
      <header className="App-header">
        <h1>Real Estate & Land Registry dApp</h1>
        <p>Connected Account: {account || "Not connected"}</p>
      </header>

      {isLoading ? (
        <div className="loading">Loading...</div>
      ) : (
        <div className="content">
          <div className="section">
            <h2>Register New Property</h2>
            <form onSubmit={registerProperty}>
              <div className="form-group">
                <label>Location:</label>
                <input
                  type="text"
                  name="location"
                  value={formData.location}
                  onChange={handleInputChange}
                  required
                />
              </div>
              <div className="form-group">
                <label>Price (ETH):</label>
                <input
                  type="text"
                  name="price"
                  value={formData.price}
                  onChange={handleInputChange}
                  required
                />
              </div>
              <div className="form-group">
                <label>Details:</label>
                <textarea
                  name="details"
                  value={formData.details}
                  onChange={handleInputChange}
                  required
                />
              </div>
              <div className="form-group">
                <label>Token URI (metadata URL):</label>
                <input
                  type="text"
                  name="tokenURI"
                  value={formData.tokenURI}
                  onChange={handleInputChange}
                  required
                />
              </div>
              <button type="submit">Register Property</button>
            </form>
          </div>

          <div className="section">
            <h2>List Property For Sale</h2>
            <form onSubmit={listPropertyForSale}>
              <div className="form-group">
                <label>Select Property:</label>
                <select
                  value={selectedProperty ? selectedProperty.id : ""}
                  onChange={(e) => {
                    const selected = properties.find(
                      (p) => p.id.toString() === e.target.value
                    );
                    setSelectedProperty(selected);
                  }}
                  required
                >
                  <option value="">-- Select Property --</option>
                  {properties
                    .filter(
                      (p) =>
                        p.owner.toLowerCase() === account.toLowerCase() &&
                        !p.isForSale
                    )
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.location} - {p.price} ETH
                      </option>
                    ))}
                </select>
              </div>
              {selectedProperty && (
                <div className="form-group">
                  <label>Sale Price (ETH):</label>
                  <input
                    type="text"
                    value={salePrice}
                    onChange={(e) => setSalePrice(e.target.value)}
                    required
                  />
                </div>
              )}
              <button type="submit" disabled={!selectedProperty}>
                List For Sale
              </button>
            </form>
          </div>

          <div className="section">
            <h2>Properties For Sale</h2>
            <div className="properties-grid">
              {properties
                .filter((p) => p.isForSale)
                .map((property) => (
                  <div key={property.id} className="property-card">
                    <h3>{property.location}</h3>
                    <p>
                      <strong>Price:</strong> {property.price} ETH
                    </p>
                    <p>
                      <strong>Details:</strong> {property.details}
                    </p>
                    <button
                      onClick={() => buyProperty(property.id, property.price)}
                      disabled={
                        property.owner.toLowerCase() === account.toLowerCase()
                      }
                    >
                      Buy Property
                    </button>
                  </div>
                ))}
              {properties.filter((p) => p.isForSale).length === 0 && (
                <p>No properties available for sale.</p>
              )}
            </div>
          </div>

          <div className="section">
            <h2>Create Fractional Property Investment</h2>
            <form onSubmit={createFractionalProperty}>
              <div className="form-group">
                <label>Property Name:</label>
                <input
                  type="text"
                  name="name"
                  value={fractionalFormData.name}
                  onChange={handleFractionalInputChange}
                  required
                />
              </div>
              <div className="form-group">
                <label>Token Symbol:</label>
                <input
                  type="text"
                  name="symbol"
                  value={fractionalFormData.symbol}
                  onChange={handleFractionalInputChange}
                  required
                />
              </div>
              <div className="form-group">
                <label>Property Value (ETH):</label>
                <input
                  type="text"
                  name="value"
                  value={fractionalFormData.value}
                  onChange={handleFractionalInputChange}
                  required
                />
              </div>
              <div className="form-group">
                <label>Location:</label>
                <input
                  type="text"
                  name="location"
                  value={fractionalFormData.location}
                  onChange={handleFractionalInputChange}
                  required
                />
              </div>
              <div className="form-group">
                <label>Details:</label>
                <textarea
                  name="details"
                  value={fractionalFormData.details}
                  onChange={handleFractionalInputChange}
                  required
                />
              </div>
              <div className="form-group">
                <label>Total Shares:</label>
                <input
                  type="number"
                  name="totalShares"
                  value={fractionalFormData.totalShares}
                  onChange={handleFractionalInputChange}
                  required
                />
              </div>
              <button type="submit">Create Fractional Property</button>
            </form>
          </div>

          <div className="section">
            <h2>Fractional Properties</h2>
            <div className="properties-grid">
              {fractionalProperties.map((property, index) => (
                <div key={index} className="property-card">
                  <h3>
                    {property.name} ({property.symbol})
                  </h3>
                  <p>
                    <strong>Location:</strong> {property.location}
                  </p>
                  <p>
                    <strong>Total Value:</strong> {property.value} ETH
                  </p>
                  <p>
                    <strong>Share Price:</strong>{" "}
                    {(
                      parseFloat(property.value) /
                      parseFloat(property.totalShares)
                    ).toFixed(6)}{" "}
                    ETH
                  </p>
                  <p>
                    <strong>Total Shares:</strong> {property.totalShares}
                  </p>
                  <div className="form-group">
                    <label>Buy Shares:</label>
                    <input
                      type="number"
                      value={shareAmount}
                      onChange={(e) => setShareAmount(e.target.value)}
                      min="1"
                      max={property.totalShares}
                    />
                    <button onClick={() => buyShares(property)}>
                      Buy Shares
                    </button>
                  </div>
                </div>
              ))}
              {fractionalProperties.length === 0 && (
                <p>No fractional properties available.</p>
              )}
            </div>
          </div>

          <div className="section">
            <h2>My Properties</h2>
            <div className="properties-grid">
              {properties
                .filter((p) => p.owner.toLowerCase() === account.toLowerCase())
                .map((property) => (
                  <div key={property.id} className="property-card">
                    <h3>{property.location}</h3>
                    <p>
                      <strong>Price:</strong> {property.price} ETH
                    </p>
                    <p>
                      <strong>Details:</strong> {property.details}
                    </p>
                    <p>
                      <strong>For Sale:</strong>{" "}
                      {property.isForSale ? "Yes" : "No"}
                    </p>
                  </div>
                ))}
              {properties.filter(
                (p) => p.owner.toLowerCase() === account.toLowerCase()
              ).length === 0 && <p>You don't own any properties yet.</p>}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;