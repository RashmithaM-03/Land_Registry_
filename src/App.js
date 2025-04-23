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
  const [shareAmounts, setShareAmounts] = useState({});
  const [loadingError, setLoadingError] = useState("");

  const PROPERTY_REGISTRY_ADDRESS =
    "0xB3f6bDFDCED73ca2D1ccFA4BF980088BF2089c2f";

  useEffect(() => {
    const init = async () => {
      try {
        console.log("Initializing application...");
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
          console.log("Connected account:", accounts[0]);
          setAccount(accounts[0]);

          const web3Signer = web3Provider.getSigner();
          setSigner(web3Signer);

          // Create contract instance
          const registry = new ethers.Contract(
            PROPERTY_REGISTRY_ADDRESS,
            PropertyRegistry.abi,
            web3Signer
          );
          console.log("Contract instance created");
          setPropertyRegistryContract(registry);

          // Load properties
          await loadProperties(registry, accounts[0]);
          // Load fractional properties from localStorage if available
          loadFractionalProperties(accounts[0]);

          setIsLoading(false);
        } else {
          setLoadingError("Please install MetaMask to use this application");
          setIsLoading(false);
        }
      } catch (error) {
        console.error("Error initializing app:", error);
        setLoadingError(`Error initializing app: ${error.message}`);
        setIsLoading(false);
      }
    };

    init();

    // Setup event listener for account changes
    if (window.ethereum) {
      window.ethereum.on("accountsChanged", (accounts) => {
        console.log("Account changed to:", accounts[0]);
        setAccount(accounts[0]);
        if (propertyRegistryContract) {
          loadProperties(propertyRegistryContract, accounts[0]);
          loadFractionalProperties(accounts[0]);
        }
      });
    }

    // Cleanup function
    return () => {
      if (window.ethereum) {
        window.ethereum.removeListener("accountsChanged", () => {});
      }
    };
  }, []);

  // Function to load fractional properties from local storage
  const loadFractionalProperties = (userAccount) => {
    try {
      const storedProperties = localStorage.getItem("fractionalProperties");
      if (storedProperties) {
        const parsedProperties = JSON.parse(storedProperties);
        console.log(
          "Loaded fractional properties from storage:",
          parsedProperties
        );
        setFractionalProperties(parsedProperties);

        // Initialize share amounts state
        const initialShareAmounts = {};
        parsedProperties.forEach((prop) => {
          initialShareAmounts[prop.address] = "";
        });
        setShareAmounts(initialShareAmounts);
      }
    } catch (error) {
      console.error("Error loading fractional properties from storage:", error);
    }
  };

  // Function to save fractional properties to local storage
  const saveFractionalProperties = (properties) => {
    try {
      localStorage.setItem("fractionalProperties", JSON.stringify(properties));
    } catch (error) {
      console.error("Error saving fractional properties to storage:", error);
    }
  };

  const loadProperties = async (contract, userAccount) => {
    try {
      console.log("Starting to load properties...");
      console.log("Contract address:", contract.address);
      console.log("Connected account:", userAccount);

      try {
        // Try both methods to get properties

        // Method 1: Using events
        console.log("Attempting to load via events...");
        const filter = contract.filters.PropertyRegistered();
        console.log("Filter created");

        const events = await contract.queryFilter(filter);
        console.log(`Found ${events.length} property events`);

        const loadedProperties = [];

        // If we found events, process them
        if (events.length > 0) {
          for (const event of events) {
            const tokenId = event.args.tokenId;

            try {
              try {
                // Check if token exists
                await contract.ownerOf(tokenId);

                const propertyDetails = await contract.getPropertyDetails(
                  tokenId
                );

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
                console.log(
                  `Token #${tokenId} no longer exists or cannot be accessed`
                );
              }
            } catch (err) {
              console.error(`Error loading property #${tokenId}:`, err);
            }
          }
        } else {
          // Method 2: Try counting approach if events don't work
          console.log("No events found, trying counter approach...");

          let tokenCount;
          try {
            // Try different ways to get token count
            try {
              tokenCount = await contract.totalSupply();
              console.log(
                "Retrieved count via totalSupply:",
                tokenCount.toString()
              );
            } catch (error) {
              try {
                tokenCount = await contract.tokenCounter();
                console.log(
                  "Retrieved count via tokenCounter:",
                  tokenCount.toString()
                );
              } catch (error) {
                try {
                  tokenCount = await contract.getPropertyCount();
                  console.log(
                    "Retrieved count via getPropertyCount:",
                    tokenCount.toString()
                  );
                } catch (error) {
                  console.error(
                    "Could not determine property count via any method"
                  );
                  return;
                }
              }
            }

            const count = tokenCount.toNumber
              ? tokenCount.toNumber()
              : Number(tokenCount);
            console.log(`Found ${count} properties via counter method`);

            // Loop through all properties
            for (let i = 1; i <= count; i++) {
              try {
                const propertyDetails = await contract.getPropertyDetails(i);
                loadedProperties.push({
                  id: i,
                  location: propertyDetails.location,
                  price: ethers.utils.formatEther(propertyDetails.price),
                  owner: propertyDetails.owner,
                  isForSale: propertyDetails.isForSale,
                  details: propertyDetails.propertyDetails,
                });
                console.log(`Loaded property #${i} via counter method`);
              } catch (err) {
                console.error(`Error loading property #${i}:`, err);
              }
            }
          } catch (countErr) {
            console.error("Error using counter methods:", countErr);
          }
        }

        console.log("Loaded properties:", loadedProperties);
        setProperties(loadedProperties);

        // Clear any previous error if we're successful
        setLoadingError("");
      } catch (methodErr) {
        console.error("Both property loading methods failed:", methodErr);
        setLoadingError(
          "Failed to load properties. Check console for details."
        );
      }
    } catch (error) {
      console.error("Error in loadProperties function:", error);
      setLoadingError(`Error loading properties: ${error.message}`);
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

  const handleShareAmountChange = (propertyAddress, value) => {
    setShareAmounts({
      ...shareAmounts,
      [propertyAddress]: value,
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
        tokenURI: formData.tokenURI,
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
      const event = receipt.events.find(
        (e) => e.event === "PropertyRegistered"
      );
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
      await loadProperties(propertyRegistryContract, account);
      alert("Property registered successfully!");
    } catch (error) {
      console.error("Error registering property:", error);
      alert(`Failed to register property: ${error.message}`);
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

      console.log("Deploying fractional property contract with params:", {
        name: fractionalFormData.name,
        symbol: fractionalFormData.symbol,
        value: fractionalFormData.value + " ETH",
        details: fractionalFormData.details,
        location: fractionalFormData.location,
        totalShares: fractionalFormData.totalShares,
      });

      const fractionalContract = await FractionalPropertyFactory.deploy(
        fractionalFormData.name,
        fractionalFormData.symbol,
        value,
        fractionalFormData.details,
        fractionalFormData.location,
        totalShares
      );

      console.log("Waiting for deployment transaction to be mined...");
      await fractionalContract.deployed();
      console.log(
        "Fractional property contract deployed at:",
        fractionalContract.address
      );

      // Add to fractional properties list
      const newProperty = {
        address: fractionalContract.address,
        name: fractionalFormData.name,
        symbol: fractionalFormData.symbol,
        value: fractionalFormData.value,
        details: fractionalFormData.details,
        location: fractionalFormData.location,
        totalShares: fractionalFormData.totalShares,
        sharesBought: 0,
        owner: account,
      };

      const updatedProperties = [...fractionalProperties, newProperty];
      setFractionalProperties(updatedProperties);

      // Update share amounts state
      setShareAmounts({
        ...shareAmounts,
        [fractionalContract.address]: "",
      });

      // Save to localStorage
      saveFractionalProperties(updatedProperties);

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
      alert(`Failed to create fractional property: ${error.message}`);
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

      console.log(
        `Listing property #${selectedProperty.id} for sale at ${salePrice} ETH`
      );
      const tx = await propertyRegistryContract.listPropertyForSale(
        selectedProperty.id,
        price
      );

      console.log("Transaction sent, waiting for confirmation:", tx.hash);
      await tx.wait();
      console.log("Property listed for sale");

      // Reload properties
      await loadProperties(propertyRegistryContract, account);

      // Reset
      setSelectedProperty(null);
      setSalePrice("");

      alert("Property listed for sale successfully!");
    } catch (error) {
      console.error("Error listing property for sale:", error);
      alert(`Failed to list property for sale: ${error.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  const buyProperty = async (propertyId, price) => {
    try {
      setIsLoading(true);

      const priceInWei = ethers.utils.parseEther(price);

      console.log(`Buying property #${propertyId} for ${price} ETH`);
      const tx = await propertyRegistryContract.buyProperty(propertyId, {
        value: priceInWei,
      });

      console.log("Transaction sent, waiting for confirmation:", tx.hash);
      await tx.wait();
      console.log("Property purchased");

      // Reload properties
      await loadProperties(propertyRegistryContract, account);

      alert("Property purchased successfully!");
    } catch (error) {
      console.error("Error buying property:", error);
      alert(`Failed to buy property: ${error.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  const buyShares = async (fractionalProperty) => {
    try {
      const shareAmount = shareAmounts[fractionalProperty.address];
      if (!shareAmount || parseInt(shareAmount) <= 0) {
        alert("Please enter a valid share amount");
        return;
      }

      setIsLoading(true);

      const fractionalContract = new ethers.Contract(
        fractionalProperty.address,
        FractionalProperty.abi,
        signer
      );

      // Calculate share price as propertyValue / totalShares
      const propertyValue = ethers.utils.parseEther(fractionalProperty.value);
      const totalShares = ethers.BigNumber.from(fractionalProperty.totalShares);
      const sharePrice = propertyValue.div(totalShares);
      const numberOfShares = ethers.BigNumber.from(shareAmount);
      const totalCost = sharePrice.mul(numberOfShares);

      console.log(
        `Buying ${shareAmount} shares of ${
          fractionalProperty.name
        } for ${ethers.utils.formatEther(totalCost)} ETH`
      );
      console.log(`Contract address: ${fractionalProperty.address}`);
      console.log(`Share price: ${ethers.utils.formatEther(sharePrice)} ETH`);

      // Calling buyShares function from the smart contract
      const tx = await fractionalContract.buyShares(numberOfShares, {
        value: totalCost,
      });

      console.log("Transaction sent, waiting for confirmation:", tx.hash);
      await tx.wait();
      console.log("Shares purchased successfully");

      // Update user's share balance
      const userShares = await fractionalContract.balanceOf(account);
      console.log(`User now has ${userShares.toString()} shares`);

      // Update the fractional property in state
      const updatedProperties = fractionalProperties.map((p) => {
        if (p.address === fractionalProperty.address) {
          return {
            ...p,
            sharesBought: userShares.toString(),
          };
        }
        return p;
      });

      setFractionalProperties(updatedProperties);
      saveFractionalProperties(updatedProperties);

      // Reset share amount for this property
      setShareAmounts({
        ...shareAmounts,
        [fractionalProperty.address]: "",
      });

      alert("Shares purchased successfully!");
    } catch (error) {
      console.error("Error buying shares:", error);
      alert(`Failed to buy shares: ${error.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  // Function to check user share balance
  const checkShareBalance = async (propertyAddress) => {
    try {
      const fractionalContract = new ethers.Contract(
        propertyAddress,
        FractionalProperty.abi,
        signer
      );

      const userShares = await fractionalContract.balanceOf(account);

      // Update the property in state
      const updatedProperties = fractionalProperties.map((p) => {
        if (p.address === propertyAddress) {
          return {
            ...p,
            sharesBought: userShares.toString(),
          };
        }
        return p;
      });

      setFractionalProperties(updatedProperties);
      saveFractionalProperties(updatedProperties);
    } catch (error) {
      console.error("Error checking share balance:", error);
    }
  };

  // Check share balances for all properties when account changes
  useEffect(() => {
    if (account && signer && fractionalProperties.length > 0) {
      fractionalProperties.forEach((property) => {
        checkShareBalance(property.address);
      });
    }
  }, [account, signer, fractionalProperties.length]);

  return (
    <div className="App">
      <header className="App-header">
        <h1>Real Estate & Land Registry dApp</h1>
        <p>Connected Account: {account || "Not connected"}</p>
      </header>

      {isLoading ? (
        <div className="loading">Loading...</div>
      ) : loadingError ? (
        <div className="error-message">
          <p>{loadingError}</p>
          <button
            onClick={() => loadProperties(propertyRegistryContract, account)}
          >
            Retry Loading Properties
          </button>
        </div>
      ) : (
        <div className="content">
          <div className="section">
            <h2>Register New Property</h2>
            <form onSubmit={registerProperty}>
              <div className="form-group">
                <label htmlFor="location">Location:</label>
                <input
                  type="text"
                  id="location"
                  name="location"
                  value={formData.location}
                  onChange={handleInputChange}
                  autoComplete="street-address"
                  required
                />
              </div>
              <div className="form-group">
                <label htmlFor="price">Price (ETH):</label>
                <input
                  type="text"
                  id="price"
                  name="price"
                  value={formData.price}
                  onChange={handleInputChange}
                  autoComplete="off"
                  required
                />
              </div>
              <div className="form-group">
                <label htmlFor="details">Details:</label>
                <textarea
                  id="details"
                  name="details"
                  value={formData.details}
                  onChange={handleInputChange}
                  required
                />
              </div>
              <div className="form-group">
                <label htmlFor="tokenURI">Token URI (metadata URL):</label>
                <input
                  type="text"
                  id="tokenURI"
                  name="tokenURI"
                  value={formData.tokenURI}
                  onChange={handleInputChange}
                  autoComplete="off"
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
                <label htmlFor="propertySelect">Select Property:</label>
                <select
                  id="propertySelect"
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
                  <label htmlFor="salePrice">Sale Price (ETH):</label>
                  <input
                    type="text"
                    id="salePrice"
                    value={salePrice}
                    onChange={(e) => setSalePrice(e.target.value)}
                    autoComplete="off"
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
                    <div className="price-tag">{property.price} ETH</div>
                    <div className="property-details">
                      <p>
                        <strong>Details:</strong> {property.details}
                      </p>
                      <p>
                        <strong>Status:</strong>
                        <span
                          className={`status-badge ${
                            property.isForSale ? "for-sale" : "not-for-sale"
                          }`}
                        >
                          {property.isForSale ? "For Sale" : "Not For Sale"}
                        </span>
                      </p>
                    </div>
                    <div className="property-footer">
                      <button
                        onClick={() => buyProperty(property.id, property.price)}
                        disabled={
                          property.owner.toLowerCase() === account.toLowerCase()
                        }
                      >
                        Buy Property
                      </button>
                    </div>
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
                <label htmlFor="fractionalName">Property Name:</label>
                <input
                  type="text"
                  id="fractionalName"
                  name="name"
                  value={fractionalFormData.name}
                  onChange={handleFractionalInputChange}
                  autoComplete="off"
                  required
                />
              </div>
              <div className="form-group">
                <label htmlFor="fractionalSymbol">Token Symbol:</label>
                <input
                  type="text"
                  id="fractionalSymbol"
                  name="symbol"
                  value={fractionalFormData.symbol}
                  onChange={handleFractionalInputChange}
                  autoComplete="off"
                  required
                />
              </div>
              <div className="form-group">
                <label htmlFor="fractionalValue">Property Value (ETH):</label>
                <input
                  type="text"
                  id="fractionalValue"
                  name="value"
                  value={fractionalFormData.value}
                  onChange={handleFractionalInputChange}
                  autoComplete="off"
                  required
                />
              </div>
              <div className="form-group">
                <label htmlFor="fractionalLocation">Location:</label>
                <input
                  type="text"
                  id="fractionalLocation"
                  name="location"
                  value={fractionalFormData.location}
                  onChange={handleFractionalInputChange}
                  autoComplete="street-address"
                  required
                />
              </div>
              <div className="form-group">
                <label htmlFor="fractionalDetails">Details:</label>
                <textarea
                  id="fractionalDetails"
                  name="details"
                  value={fractionalFormData.details}
                  onChange={handleFractionalInputChange}
                  required
                />
              </div>
              <div className="form-group">
                <label htmlFor="fractionalShares">Total Shares:</label>
                <input
                  type="number"
                  id="fractionalShares"
                  name="totalShares"
                  value={fractionalFormData.totalShares}
                  onChange={handleFractionalInputChange}
                  autoComplete="off"
                  required
                />
              </div>
              <button type="submit">Create Fractional Property</button>
            </form>
          </div>

          <div className="section">
            <h2>Fractional Properties</h2>
            <div className="properties-grid">
              {fractionalProperties.map((property) => (
                <div key={property.address} className="property-card">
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
                  <p>
                    <strong>Your Shares:</strong> {property.sharesBought || 0}
                  </p>
                  <div className="form-group">
                    <label htmlFor={`sharesAmount-${property.address}`}>
                      Buy Shares:
                    </label>
                    <input
                      type="number"
                      id={`sharesAmount-${property.address}`}
                      value={shareAmounts[property.address] || ""}
                      onChange={(e) =>
                        handleShareAmountChange(
                          property.address,
                          e.target.value
                        )
                      }
                      min="1"
                      max={property.totalShares}
                      autoComplete="off"
                    />
                    <button
                      onClick={() => buyShares(property)}
                      disabled={
                        !shareAmounts[property.address] ||
                        parseInt(shareAmounts[property.address]) <= 0 ||
                        parseInt(shareAmounts[property.address]) >
                          parseInt(property.totalShares) -
                            parseInt(property.sharesBought || 0)
                      }
                    >
                      Buy Shares
                    </button>
                  </div>
                  <button onClick={() => checkShareBalance(property.address)}>
                    Refresh Share Balance
                  </button>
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
