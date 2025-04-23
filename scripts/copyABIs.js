const fs = require("fs");
const path = require("path");

// Contract list with correct Solidity file names
const contracts = [
  { file: "PropertyRegistry.sol", name: "PropertyRegistry" },
  { file: "FractionalProperty.sol", name: "FractionalProperty" },
];

contracts.forEach(({ file, name }) => {
  const srcPath = path.resolve(
    __dirname,
    `../artifacts/contracts/${file}/${name}.json`
  );
  const destPath = path.resolve(__dirname, `../src/contracts/${name}.json`);

  if (fs.existsSync(srcPath)) {
    fs.copyFileSync(srcPath, destPath);
    console.log(`✔ Copied ${name}.json to frontend`);
  } else {
    console.warn(`⚠ ABI not found for ${name} at ${srcPath}`);
  }
});
