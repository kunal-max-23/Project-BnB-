const express=require("express");
const app=express();
const crypto= require("crypto");
require("dotenv").config();
const nodemailer=require("nodemailer");

const resend = require("./init/resend");
const mongoose=require("mongoose");
const Booking = require("./model/booking.js");
const Review= require("./model/review.js");

const session = require("express-session");
const passport = require("passport");
const LocalStrategy = require("passport-local");
const User = require("./model/user.js");

const Listing=require("./model/listing.js");
const path=require("path");

const methodOverride=require("method-override");

const MONGO_URL = process.env.MONGO_URL;

main()
.then(()=>{
  console.log("connected to DB");
})
.catch((err)=>{
  console.log(err);
});
 
async function main(){
  await mongoose.connect(MONGO_URL, { dbName: "bnb" });
}

app.set("view engine","ejs");
app.set("views",path.join(__dirname, "views"));

app.use(
  session({
    secret:"bnb-development-secret",
    resave: false,
    saveUninitialized: false,

  })
);

app.use(passport.initialize());
app.use(passport.session());
passport.use( new LocalStrategy(User.authenticate()));
passport.serializeUser(User.serializeUser());
passport.deserializeUser(User.deserializeUser());


app.use(express.urlencoded({extended:true}));
app.use(methodOverride("_method"));
app.use(express.static(path.join(__dirname, "public")));
app.use((req, res, next) => {
  res.locals.currentUser = req.user || null;
  next();
});


console.log({
  emailLoaded: Boolean(process.env.EMAIL_USER),
  appPasswordLoaded: Boolean(process.env.EMAIL_APP_PASSWORD),
  appPasswordLength: process.env.EMAIL_APP_PASSWORD?.length,
});

const transporter=nodemailer.createTransport({
  service:"gmail",
  auth:{
    user:(process.env.EMAIL_USER || process.env.email_user),
    pass:(process.env.EMAIL_APP_PASSWORD || process.env.email_app_password),

  },

});


const isLoggedIn=(req,res,next)=>{

  if(!req.isAuthenticated()){
    return res.redirect("/login");
  }
  next();

};



const isOwner = async (req, res, next) => {
  try {
    const listing = await Listing.findById(req.params.id);

    if (!listing) {
      return res.status(404).send("Listing not found");
    }

    if (
      !listing.owner ||
      !listing.owner.equals(req.user._id)
    ) {
      return res.status(403).send("You are not the Owner");
    }

    req.listing = listing;
    next();

  } catch (err) {
    next(err);
  }
};

app.get("/",(req,res)=>{
  res.render("home.ejs");
});

app.get("/register",(req,res)=>{
  res.render("register.ejs");

});


app.post("/register", async (req,res)=>{
  
try{
  const {username,email,password}=req.body;

   if (!username || !email || !password) {
      return res.status(400).send("Username, email, and password are required");
   }

  const newUser= new User({username,email});
  await User.register(newUser,password);
  res.redirect("/login");
   } catch (err) {
    if (err.name === "UserExistsError" || err.code === 11000) {
      return res.status(409).send("Username or email is already registered");
    }
    next(err);
  }

});

app.get("/login", (req,res)=>{
  res.render("login.ejs");

})

app.post("/login", passport.authenticate("local",{failureRedirect:"/login",
}),
(req,res)=>{
 res.redirect("/listings");
});

app.get("/forgot-password",(req,res)=>{
  res.render("forgot-password.ejs");
});

app.post("/forgot-password",async (req,res,next)=>{

  try {
    const user = await User.findOne({
      email: req.body.email
    });

    if (!user) {
      return res.status(200).send(
        "If your account exists, a reset link will be sent."
      );
    }

    const resetToken = crypto.randomBytes(32).toString("hex");

    user.resetPasswordToken = crypto
      .createHash("sha256")
      .update(resetToken)
      .digest("hex");

    user.resetPasswordExpires =
      Date.now() + 15 * 60 * 1000;

    await user.save();

    const resetLink =
      `${process.env.CLIENT_URL}/reset-password/${resetToken}`;

    const { data, error } = await resend.emails.send({
      from: "BnB App <onboarding@resend.dev>",
      to: [user.email],
      subject: "Reset your BnB password",
      html: `
        <h2>Password Reset</h2>

        <p>Click the link below to change your password:</p>

        <a href="${resetLink}">
          Reset Password
        </a>

        <p>This link will expire in 15 minutes.</p>

        <p>If you didn't request this, ignore this email.</p>
      `
    });

    if (error) {
      throw new Error(error.message);
    }

    res.send(
      "Reset link is sent to your email. Kindly check your inbox."
    );

  } catch (err) {
    next(err);
  }
});


app.get("/reset-password/:token", async (req,res,next)=>{
  try{
    const hashedToken = crypto
      .createHash("sha256")
      .update(req.params.token)
      .digest("hex");

    const user= await User.findOne({
      resetPasswordToken: hashedToken,
      resetPasswordExpires:{$gt: Date.now()},
    })

    if(!user){
      return res.status(400).send("reset link invalid or expired");

    }
    res.render("reset-password.ejs",{token:req.params.token});
  }catch(err){
    next(err);
  }
});

app.post("/reset-password/:token", async (req, res, next) => {

  try {
    const hashedToken = crypto
      .createHash("sha256")
      .update(req.params.token)
      .digest("hex");

    const user = await User.findOne({
      resetPasswordToken: hashedToken,
      resetPasswordExpires: { $gt: Date.now() },
    });

    if (!user) {
      return res.status(400).send(
        "Reset link invalid hai ya expire ho gaya."
      );
    }

    const { newPassword } = req.body;

    if (!newPassword) {
      return res.status(400).send(
        "Naya password enter karo."
      );
    }

    if (newPassword.length < 8) {
      return res.status(400).send(
        "Password minimum 8 characters ka hona chahiye."
      );
    }

    await user.setPassword(newPassword);

    user.resetPasswordToken = undefined;
    user.resetPasswordExpires = undefined;

    await user.save();

    res.redirect("/login");

  } catch (err) {
    next(err);
  }
});


app.get("/listings", isLoggedIn, async (req, res, next) => {
  try {
    const { q = "", location = "", minPrice = "", maxPrice = "", sort = "" } = req.query;
    const filters = { q: String(q).trim(), location: String(location).trim(),
      minPrice: String(minPrice), maxPrice: String(maxPrice), sort: String(sort) };
    const query = {};
    const literal = (value) => value.split("").map((char) => ".*+?^$()[]{}|".includes(char) || char.charCodeAt(0) === 92 ? String.fromCharCode(92) + char : char).join("");
    if (filters.q) {
      const pattern = new RegExp(literal(filters.q), "i");
      query.$or = [{ title: pattern }, { description: pattern }, { location: pattern }, { country: pattern }];
    }
    if (filters.location) {
      const pattern = new RegExp(literal(filters.location), "i");
      query.$and = [{ $or: [{ location: pattern }, { country: pattern }] }];
    }
    const price = {};
    for (const [field, operator] of [["minPrice", "$gte"], ["maxPrice", "$lte"]]) {
      if (filters[field] !== "") {
        const value = Number(filters[field]);
        if (!Number.isFinite(value) || value < 0) return res.status(400).send("Invalid price filter");
        price[operator] = value;
      }
    }
    if (price.$gte !== undefined && price.$lte !== undefined && price.$gte > price.$lte) {
      return res.status(400).send("Minimum price must be below maximum price");
    }
    if (Object.keys(price).length) query.price = price;
    const order = filters.sort === "price-asc" ? { price: 1 } :
      filters.sort === "price-desc" ? { price: -1 } : { _id: -1 };
    const allListings = await Listing.find(query).sort(order);
    const user = await User.findById(req.user._id).select("favourites");
    res.render("index.ejs", { allListings, filters, favouriteIds: user.favourites.map(String) });
  } catch (err) {
    next(err);
  }
});

app.get("/favourites", isLoggedIn, async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id).populate("favourites");
    const allListings = user.favourites.filter(Boolean);
    res.render("index.ejs", { allListings, filters: {},
      favouriteIds: allListings.map((listing) => String(listing._id)), isFavourites: true });
  } catch (err) { next(err); }
});

app.post("/listings/:id/favourite", isLoggedIn, async (req, res, next) => {
  try {
    if (!await Listing.exists({ _id: req.params.id })) return res.status(404).send("Listing not found");
    await User.findByIdAndUpdate(req.user._id, { $addToSet: { favourites: req.params.id } });
    res.redirect("/favourites");
  } catch (err) { next(err); }
});

app.post("/listings/:id/unfavourite", isLoggedIn, async (req, res, next) => {
  try {
    await User.findByIdAndUpdate(req.user._id, { $pull: { favourites: req.params.id } });
    res.redirect("/favourites");
  } catch (err) { next(err); }
});

app.post("/logout",(req,res,next)=>{
  req.logout((err)=>{
    if(err){
      return next(err);

    }

    res.redirect("/listings");
  });
});

app.get("/change-password", isLoggedIn, (req, res) => {
  res.render("change-password.ejs");
});

app.post("/change-password", isLoggedIn, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;

    await req.user.changePassword(currentPassword, newPassword);

    res.redirect("/listings");
  } catch (err) {
    res.status(400).send("Current password is wrong or new password is invalid...");
  }
});

app.get("/listings/new",isLoggedIn, (req,res)=>{
  res.render("new.ejs");
});

app.get("/listings/:id", isLoggedIn, async (req, res) => {
  const { id } = req.params;
  const listing = await Listing.findById(id).populate("reviews");
 if (!listing) {
    return res.status(404).send("Listing not found");
  }

  const user = await User.findById(req.user._id).select("favourites");
  const isFavourite = user.favourites.some((id) => String(id) === String(listing._id));
  res.render("show.ejs", { listing, isFavourite, 
    currentUser:req.user,
    mapboxToken: process.env.MAPBOX_PUBLIC_TOKEN,});
});

app.post("/listings", isLoggedIn, async (req,res)=>{
  const newListing= new Listing(req.body.listing);
  newListing.owner=req.user._id;
  await newListing.save();
  res.redirect("/listings");
});

app.get("/listings/:id/edit", isLoggedIn,isOwner, async (req,res)=>{
  let {id}=  req.params;
  const listing =await Listing.findById(id);
  res.render("edit.ejs",{listing:req.listing }); 
});

app.put("/listings/:id", isLoggedIn, isOwner, async (req, res) => {
    const { title, description, image, price, location, country } =
    req.body.listing;

  await Listing.findByIdAndUpdate(req.listing._id,
     { ...req.body.listing },
      { title, description, image, price, location, country },
      { runValidators: true }
    );
  res.redirect(`/listings/${req.listing._id}`);
});

app.delete("/listings/:id", isLoggedIn, isOwner, async (req, res) => {
  const id = req.listing._id;
  await Review.deleteMany({
    _id: { $in: req.listing.reviews },
  });
  let deletedListing = await Listing.findByIdAndDelete(id);
  console.log(deletedListing);
  res.redirect("/listings");
});


app.post("/listings/:id/reviews", isLoggedIn, async(req,res)=>{
  
  const {id}= req.params;
  const listing= await Listing.findById(id);

  if(!listing){
    return res.status(404).send("listing not found");
  }
  const newReview =new Review(req.body.review);
  newReview.author=req.user._id;
  await newReview.save();

  listing.reviews.push(newReview._id);
  await listing.save();

  res.redirect(`/listings/${id}`);
});

app.delete("/listings/:id/reviews/:reviewId", isLoggedIn, async (req, res) => {
 const {id, reviewId}= req.params;
 const listing=await Listing.findById(id);
 const review = await Review.findById(reviewId);

if (!review.author || !review.author.equals(req.user._id)) {
   return res.status(403).send("You cannot delete someone else's review");
  }

 listing.reviews.pull(reviewId);
 await listing.save();
 await Review.findByIdAndDelete(reviewId);
 res.redirect(`/listings/${id}`);

});

app.post("/listings/:id/bookings", isLoggedIn, async (req, res, next) => {
  try {
    const { id } = req.params;
    const { checkIn, checkOut, guests } = req.body.booking || {};

    const listing = await Listing.findById(id);

    if (!listing) {
      return res.status(404).send("Listing nahi mili.");
    }

    const checkInDate = new Date(checkIn);
    const checkOutDate = new Date(checkOut);
    const guestCount = Number(guests);

    if (
      Number.isNaN(checkInDate.getTime()) ||
      Number.isNaN(checkOutDate.getTime()) ||
      checkOutDate <= checkInDate
    ) {
      return res.status(400).send("Check-out date, check-in ke baad honi chahiye.");
    }

    if (!Number.isInteger(guestCount) || guestCount < 1) {
      return res.status(400).send("Guests ki valid sankhya enter karo.");
    }

    const overlappingBooking = await Booking.findOne({
      listing: id,
      status: "confirmed",
      checkIn: { $lt: checkOutDate },
      checkOut: { $gt: checkInDate },
    });

    if (overlappingBooking) {
      return res.status(409).send("In dates par listing pehle se booked hai.");
    }

    const nights = Math.round(
      (checkOutDate - checkInDate) / (1000 * 60 * 60 * 24)
    );

    const booking = new Booking({
      listing: id,
      user: req.user._id,
      checkIn: checkInDate,
      checkOut: checkOutDate,
      guests: guestCount,
      totalPrice: listing.price * nights,
    });

    await booking.save();

    res.redirect("/my-bookings");
  } catch (err) {
    next(err);
  }
});

app.get("/my-bookings", isLoggedIn, async (req, res, next) => {
  try {
    const bookings = await Booking.find({ user: req.user._id })
      .populate("listing")
      .sort({ createdAt: -1 });

    res.render("my-bookings.ejs", { bookings });
  } catch (err) {
    next(err);
  }
});

app.delete("/bookings/:bookingId", isLoggedIn, async (req, res, next) => {
  try {
    const { bookingId } = req.params;

    const booking = await Booking.findOne({
      _id: bookingId,
      user: req.user._id,
    });

    if (!booking) {
      return res.status(404).send("No booking available.");
    }

    booking.status = "cancelled";
    await booking.save();

    res.redirect("/my-bookings");
  } catch (err) {
    next(err);
  }
});

app.use((req, res) => {
  res.status(404).send("Page not found");
});

app.use((err, req, res, next) => {
  console.error(err);

  if (res.headersSent) {
    return next(err);
  }

  if (err.name === "ValidationError") {
    return res.status(400).send(err.message);
  }

  if (err.name === "CastError") {
    return res.status(400).send("Invalid ID");
  }

  res.status(500).send("Something went wrong");
});

const PORT = process.env.PORT || 3000;
app.listen(PORT,()=>{
  console.log(`server running on port ${PORT}`);
})
