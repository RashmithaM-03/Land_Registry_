// SPDX-License-Identifier: MIT
pragma solidity ^0.8.0;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

contract FractionalProperty is ERC20, Ownable {
  uint256 public propertyValue;
  string public propertyDetails;
  string public propertyLocation;
  uint256 public totalShares;
  uint256 public sharePrice;
  bool public isActive;

  event SharesPurchased(address buyer, uint256 shares, uint256 amount);
  event SharesSold(address seller, uint256 shares, uint256 amount);
  event PropertyDetailsUpdated(string newDetails);
  event PropertyValueUpdated(uint256 newValue);

  constructor(
    string memory _name,
    string memory _symbol,
    uint256 _propertyValue,
    string memory _propertyDetails,
    string memory _propertyLocation,
    uint256 _totalShares
  ) ERC20(_name, _symbol) {
    propertyValue = _propertyValue;
    propertyDetails = _propertyDetails;
    propertyLocation = _propertyLocation;
    totalShares = _totalShares;
    sharePrice = _propertyValue / _totalShares;
    isActive = true;
  }

  function buyShares(uint256 numberOfShares) public payable {
    require(isActive, "Property investment is not active");
    require(numberOfShares > 0, "Must buy at least one share");
    uint256 totalCost = sharePrice * numberOfShares;
    require(msg.value >= totalCost, "Insufficient funds sent");

    // Mint new tokens to the buyer
    _mint(msg.sender, numberOfShares);

    // Return excess ETH if sent more than needed
    if (msg.value > totalCost) {
      payable(msg.sender).transfer(msg.value - totalCost);
    }

    emit SharesPurchased(msg.sender, numberOfShares, totalCost);
  }

  function sellShares(uint256 numberOfShares) public {
    require(isActive, "Property investment is not active");
    require(numberOfShares > 0, "Must sell at least one share");
    require(balanceOf(msg.sender) >= numberOfShares, "Not enough shares owned");

    uint256 saleAmount = sharePrice * numberOfShares;

    // Burn tokens from the seller
    _burn(msg.sender, numberOfShares);

    // Transfer ETH to the seller
    payable(msg.sender).transfer(saleAmount);

    emit SharesSold(msg.sender, numberOfShares, saleAmount);
  }

  // Admin functions
  function updatePropertyDetails(string memory newDetails) public onlyOwner {
    propertyDetails = newDetails;
    emit PropertyDetailsUpdated(newDetails);
  }

  function updatePropertyValue(uint256 newValue) public onlyOwner {
    propertyValue = newValue;
    sharePrice = newValue / totalShares;
    emit PropertyValueUpdated(newValue);
  }

  function toggleActive() public onlyOwner {
    isActive = !isActive;
  }

  // Need to accept ETH for the contract to work
  receive() external payable {}
}
