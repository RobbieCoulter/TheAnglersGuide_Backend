const express = require("express");
const cors = require("cors");
const multer = require("multer");
const Joi = require("joi");
const mongoose = require("mongoose");
require("dotenv").config();
const app = express();

app.use(express.static("public"));
app.use(express.json());
app.use(cors());

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, "./public/images/");
  },
  filename: (req, file, cb) => {
    cb(null, Date.now() + "-" + file.originalname);
  }
});

const upload = multer({
  storage: storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    cb(null, ["image/jpeg", "image/png", "image/webp"].includes(file.mimetype));
  }
});

mongoose
  .connect(process.env.MONGODB_URI)
  .then(() => {
    console.log("connected to mongodb");
  })
  .catch((error) => {
    console.log("couldn't connect to mongodb", error);
  });

const reviewSchema = new mongoose.Schema({
  name: String,
  category: String,
  rating: Number,
  description: String,
  main_image: String
});

const Review = mongoose.model("Review", reviewSchema);

let locations = [
  {
    _id: 1,
    name: "Charleston Harbor",
    type: "Saltwater",
    image: "charleston.png",
    description: "Charleston's harbor, creeks, and nearby inlets provide excellent inshore fishing throughout the year. Common catches include redfish, spotted seatrout, flounder, and black drum."
  },
  {
    _id: 2,
    name: "Hilton Head",
    type: "Saltwater",
    image: "hiltonhead.png",
    description: "Fish the tidal creeks, sounds, and coastal waters surrounding one of South Carolina's best-known barrier islands. Common catches include redfish, spotted seatrout, flounder, and sheepshead."
  },
  {
    _id: 3,
    name: "Murrells Inlet",
    type: "Saltwater",
    image: "murells.png",
    description: "This coastal inlet offers productive fishing from marsh creeks and jetties to nearshore and offshore waters. Common catches include flounder, redfish, black drum, and Spanish mackerel."
  },
  {
    _id: 4,
    name: "Myrtle Beach",
    type: "Saltwater",
    image: "myrtle.png",
    description: "Piers, beaches, and offshore waters give anglers a variety of ways to fish along the Grand Strand. Common catches include whiting, pompano, flounder, and Spanish mackerel."
  },
  {
    _id: 5,
    name: "Lake Murray",
    type: "Freshwater",
    image: "murray.png",
    description: "A large Midlands reservoir known for excellent bass and striped bass fishing just outside Columbia. Common catches include striped bass, largemouth bass, crappie, and catfish."
  },
  {
    _id: 6,
    name: "Lake Marion",
    type: "Freshwater",
    image: "marion.png",
    description: "South Carolina's largest lake offers expansive waters, flooded timber, and excellent fishing opportunities. Common catches include catfish, largemouth bass, striped bass, and crappie."
  },
  {
    _id: 7,
    name: "Lake Hartwell",
    type: "Freshwater",
    image: "hartwell.png",
    description: "This large Upstate reservoir provides miles of shoreline and productive fishing throughout the year. Common catches include largemouth bass, spotted bass, striped bass, and crappie."
  },
  {
    _id: 8,
    name: "Chattooga River",
    type: "Freshwater",
    image: "chattooga.png",
    description: "A scenic mountain river along the South Carolina border known for cold water and excellent trout fishing. Common catches include rainbow trout, brown trout, and brook trout."
  }
];

app.get("/api/locations", (req, res) => {
  res.send(locations);
});

app.get("/api/gear", async (req, res) => {
  const reviews = await Review.find();
  res.send(reviews);
});

app.post("/api/gear", upload.single("img"), async (req, res) => {
  const isValidReview = validateReview(req.body);

  if (isValidReview.error) {
    res.status(400).send(isValidReview.error.details[0].message);
    return;
  }

  const review = new Review({
    name: isValidReview.value.name,
    category: isValidReview.value.category,
    rating: isValidReview.value.rating,
    description: isValidReview.value.description
  });

  if (req.file) {
    review.main_image = req.file.filename;
  }

  const newReview = await review.save();

  res.status(201).send({
    success: true,
    review: newReview
  });
});

app.put("/api/gear/:id", upload.single("img"), async (req, res) => {
  const isValidUpdate = validateReview(req.body);

  if (isValidUpdate.error) {
    res.status(400).send(isValidUpdate.error.details[0].message);
    return;
  }

  if (!mongoose.isValidObjectId(req.params.id)) {
    res.status(400).send("Invalid review ID");
    return;
  }

  const fieldsToUpdate = {
    name: isValidUpdate.value.name,
    category: isValidUpdate.value.category,
    rating: isValidUpdate.value.rating,
    description: isValidUpdate.value.description
  };

  if (req.file) {
    fieldsToUpdate.main_image = req.file.filename;
  }

  const success = await Review.updateOne(
    { _id: req.params.id },
    fieldsToUpdate
  );

  if (success.matchedCount === 0) {
    res.status(404).send("We couldn't locate the review to edit");
    return;
  }

  const review = await Review.findById(req.params.id);
  res.status(200).send(review);
});

app.delete("/api/gear/:id", async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    res.status(400).send("Invalid review ID");
    return;
  }

  const review = await Review.findByIdAndDelete(req.params.id);

  if (!review) {
    res.status(404).send("We couldn't locate the review to delete");
    return;
  }

  res.status(200).send(review);
});

const validateReview = (review) => {
  const schema = Joi.object({
    name: Joi.string().trim().min(3).required(),
    category: Joi.string().valid("Rod", "Reel", "Lure", "Line", "Other").required(),
    rating: Joi.number().integer().min(1).max(5).required(),
    description: Joi.string().trim().min(10).required()
  });

  return schema.validate(review);
};

app.listen(process.env.PORT || 3000, () => {
  console.log("I'm listening");
}); 
