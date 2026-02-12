const Listing = require("../models/listing");
const Review = require("../models/review");

// INDEX - Fetches and displays all listings
module.exports.index = async (req, res) => {
    const allListings = await Listing.find({});
    return res.render("listings/index.ejs", { allListings });
};

// NEW - Renders the form to create a new listing
module.exports.renderNewForm = (req, res) => {
    return res.render("listings/new.ejs");
};

// SHOW - Displays a specific listing with reviews and owner info
module.exports.showListing = async (req, res) => {
    let { id } = req.params;
    const listing = await Listing.findById(id)
        .populate({
            path: "reviews",
            populate: { path: "author" }
        })
        .populate("owner");

    if (!listing) {
        req.flash("error", "Listing not found!");
        return res.redirect("/listings");
    }
    return res.render("listings/show.ejs", { listing });
};

// CREATE - Handles logic for new listing creation including Geocoding
module.exports.createListing = async (req, res, next) => {
    try {
        const apiKey = process.env.MAPTILER_API_KEY;
        const query = req.body.listing.location;

        const url = `https://api.maptiler.com/geocoding/${encodeURIComponent(query)}.json?key=${apiKey}`;
        const response = await fetch(url);

        if (!response.ok) {
            throw new Error("MapTiler request failed");
        }

        const geoData = await response.json();

        if (!geoData.features || geoData.features.length === 0) {
            req.flash("error", "Invalid location!");
            return res.redirect("/listings/new");
        }

        const newListing = new Listing(req.body.listing);
        newListing.owner = req.user._id;

        if (req.file) {
            newListing.image = {
                url: req.file.path,
                filename: req.file.filename,
            };
        }

        newListing.geometry = {
            type: "Point",
            coordinates: geoData.features[0].center,
        };

        await newListing.save();
        req.flash("success", "Listing Created!");
        return res.redirect("/listings");

    } catch (err) {
        return next(err);
    }
};

// EDIT - Renders the edit form
module.exports.renderEditForm = async (req, res) => {
    let { id } = req.params;
    const listing = await Listing.findById(id);

    if (!listing) {
        req.flash("error", "Listing not found!");
        return res.redirect("/listings");
    }

    let originalImageUrl = listing.image.url;
    originalImageUrl = originalImageUrl.replace("/upload", "/upload/w_250");

    return res.render("listings/edit.ejs", { listing, originalImageUrl });
};

// UPDATE - Handles the logic for updating a listing
module.exports.updateListing = async (req, res) => {
    let { id } = req.params;
    let listing = await Listing.findByIdAndUpdate(id, { ...req.body.listing });

    if (req.file) {
        let url = req.file.path;
        let filename = req.file.filename;
        listing.image = { url, filename };
        await listing.save();
    }

    req.flash("success", "Listing Updated!");
    return res.redirect(`/listings/${id}`);
};

// SEARCH - Handles the search bar logic
module.exports.searchListings = async (req, res) => {
    const { q } = req.query;
    if (!q) {
        return res.redirect("/listings");
    }

    const results = await Listing.find({
        $or: [
            { title: { $regex: q, $options: "i" } },
            { location: { $regex: q, $options: "i" } },
            { country: { $regex: q, $options: "i" } }
        ]
    });

    return res.render("listings/index.ejs", { allListings: results });
};

// CATEGORY FILTER - Missing function your router was calling
module.exports.categoryFilter = async (req, res) => {
    let { category } = req.params;
    const allListings = await Listing.find({ category: category });
    
    if (allListings.length === 0) {
        req.flash("error", `No listings found for category: ${category}`);
        return res.redirect("/listings");
    }
    
    return res.render("listings/index.ejs", { allListings });
};

// DELETE - Deletes a listing
module.exports.destroyListing = async (req, res) => {
    let { id } = req.params;
    await Listing.findByIdAndDelete(id);
    req.flash("success", "Listing Deleted!");
    return res.redirect("/listings");
};