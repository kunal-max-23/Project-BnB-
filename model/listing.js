const mongoose=require("mongoose");
const Schema= mongoose.Schema;

const listingSchema= new Schema({
  title: {
    type: String,
    required:true,
    trim: true,
    minlength: 3,
  },
  description: String,
  image: {
    filename:String,
    url:{
    type:String,
    default:  "https://images.unsplash.com/photo-1625505826533-5c80aca7d157?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxzZWFyY2h8MTJ8fGdvYXxlbnwwfHwwfHx8MA%3D%3D&auto=format&fit=crop&w=800&q=60",
  
    set: (v)=>
      v===""
     ? "https://images.unsplash.com/photo-1625505826533-5c80aca7d157?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxzZWFyY2h8MTJ8fGdvYXxlbnwwfHwwfHx8MA%3D%3D&auto=format&fit=crop&w=800&q=60"
     : v,
  }},
  price:{ type: Number,
          required:true,
           min: [0, "Price cannot be negative"],
  },
  location: {  type: String,
  required: true,
  trim: true,
  },
  country:{ type: String,
            required: true,
            trim: true,
  },
  reviews: [ {
    type: Schema.Types.ObjectId,
    ref: "Review",

  },
],

owner: {
  type:Schema.Types.ObjectId,
  ref:"User",

},
coordinates: {
  lat: {
    type: Number,
    min: -90,
    max: 90,
  },
  lng: {
    type: Number,
    min: -180,
    max: 180,
  },
}
});

const Listing=mongoose.model("Listing", listingSchema);
module.exports=Listing;
