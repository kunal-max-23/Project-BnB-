const mongoose=require("mongoose");
const Schema= mongoose.Schema;

const reviewSchema= new Schema({

  author:{
    type:Schema.Types.ObjectId,
    ref:"User",
  },

  comment:{
    type: String,
    required:true,
    trim: true,
  },

  rating:{ 
    type:Number,
    required:true,
    min: 1,
    max: 5,
  },
});


module.exports= mongoose.model("Review", reviewSchema);

