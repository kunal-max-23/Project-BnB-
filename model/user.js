const mongoose = require("mongoose");
const Schema=mongoose.Schema;
const passportLocalMongooseModule = require("passport-local-mongoose");
const passportLocalMongoose =
  passportLocalMongooseModule.default || passportLocalMongooseModule;

const userSchema= new Schema({
  email:{
    type:String,
    required:true,
    unique: true,

  },

favourites: [{
  type: Schema.Types.ObjectId,
  ref: "Listing",
}],
resetPasswordToken: String,
resetPasswordExpires: Date,

});

userSchema.plugin(passportLocalMongoose,{
    limitAttempts: true,
  maxAttempts: 5,
  interval: 1000,
  maxInterval: 5 * 60 * 1000,
});

module.exports=mongoose.model("User",userSchema);



