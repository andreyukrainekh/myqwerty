// Завантажує відгуки студії з Google Карт (Places API New) у data/reviews.json.
// Запускається щодня з .github/workflows/google-reviews.yml.
// Ключ береться з секрету GOOGLE_PLACES_API_KEY і на сайт не потрапляє.
import { writeFile } from 'node:fs/promises';

const apiKey = process.env.GOOGLE_PLACES_API_KEY;
if (!apiKey) {
    console.error('GOOGLE_PLACES_API_KEY is not set');
    process.exit(1);
}

const headers = { 'Content-Type': 'application/json', 'X-Goog-Api-Key': apiKey };

// 1. Знаходимо place id (можна задати явно через змінну GOOGLE_PLACE_ID)
let placeId = process.env.GOOGLE_PLACE_ID;
if (!placeId) {
    const search = await fetch('https://places.googleapis.com/v1/places:searchText', {
        method: 'POST',
        headers: { ...headers, 'X-Goog-FieldMask': 'places.id,places.displayName,places.formattedAddress' },
        body: JSON.stringify({
            textQuery: 'ТАМРІ студія масажу, вул. Олександра Бідного 1, Полтава',
            languageCode: 'uk',
            locationBias: { circle: { center: { latitude: 49.5733634, longitude: 34.5774897 }, radius: 500 } }
        })
    });
    const found = await search.json();
    if (!search.ok || !found.places?.length) {
        console.error('Place not found', JSON.stringify(found));
        process.exit(1);
    }
    placeId = found.places[0].id;
    console.log('Place:', found.places[0].displayName?.text, '|', found.places[0].formattedAddress, '|', placeId);
}

// 2. Деталі місця з відгуками
const fields = 'id,displayName,rating,userRatingCount,googleMapsUri,googleMapsLinks,reviews';
const response = await fetch(`https://places.googleapis.com/v1/places/${placeId}?languageCode=uk`, {
    headers: { ...headers, 'X-Goog-FieldMask': fields }
});
const place = await response.json();
if (!response.ok) {
    console.error('Places API error', JSON.stringify(place));
    process.exit(1);
}

const reviews = (place.reviews || [])
    .filter((review) => (review.originalText?.text || review.text?.text || '').trim())
    .map((review) => ({
        rating: review.rating,
        text: review.text,
        originalText: review.originalText,
        publishTime: review.publishTime,
        relativePublishTimeDescription: review.relativePublishTimeDescription,
        googleMapsUri: review.googleMapsUri,
        authorAttribution: review.authorAttribution
    }));

const data = {
    updatedAt: new Date().toISOString(),
    placeId: place.id,
    name: place.displayName?.text,
    rating: place.rating,
    userRatingCount: place.userRatingCount,
    googleMapsUri: place.googleMapsUri,
    reviewsUri: place.googleMapsLinks?.reviewsUri || place.googleMapsUri,
    writeAReviewUri: place.googleMapsLinks?.writeAReviewUri || place.googleMapsUri,
    reviews
};

await writeFile(new URL('../data/reviews.json', import.meta.url), JSON.stringify(data, null, 2) + '\n');
console.log(`Saved ${reviews.length} reviews, rating ${data.rating} (${data.userRatingCount})`);
