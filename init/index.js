const mongoose= require("mongoose");
const initData= require("./data.js");
const Listing= require("../model/listing.js");

const MONGO_URL="mongodb://localhost:27017/bnb";

main()
  .then(()=>{
    console.log("connected to db");
  })
  .catch((err)=>{
    console.log(err);
  });
  
  async function main() {
    await mongoose.connect(MONGO_URL);
  }

  const initDB =async ()=>{
    await Listing.deleteMany({});
    await Listing.insertMany(initData.data);
    console.log("data was intialized");
  };

  initDB();
