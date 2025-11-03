from flask import Flask, render_template, jsonify, request
from flask_cors import CORS
import requests
import json
from datetime import datetime

app = Flask(__name__)
CORS(app)

# API Configuration
API_URL = "https://www.microburbs.com.au/report_generator/api/suburb/properties"
API_HEADERS = {
    "Authorization": "Bearer test",
    "Content-Type": "application/json"
}

def fetch_property_data(suburb="Belmont North"):
    """Fetch property data from the Microburbs API"""
    try:
        params = {"suburb": suburb}
        print(f"Fetching data for suburb: {suburb}")
        print(f"API URL: {API_URL}")
        print(f"Params: {params}")
        
        response = requests.get(API_URL, params=params, headers=API_HEADERS, timeout=30)
        print(f"Response status code: {response.status_code}")
        
        response.raise_for_status()
        data = response.json()
        print(f"Received {len(data.get('results', []))} properties")
        return data
    except requests.RequestException as e:
        print(f"Error fetching data: {e}")
        print(f"Response content: {getattr(e.response, 'text', 'No response content')}")
        return {"results": []}

def clean_data_value(value):
    """Clean data values to ensure JSON serialization compatibility"""
    import math
    if isinstance(value, float) and (math.isnan(value) or math.isinf(value)):
        return None
    if value == "nan" or value == "NaN":
        return None
    if value == "None":
        return None
    return value

def clean_property_data(obj):
    """Recursively clean property data to remove NaN and invalid JSON values"""
    if isinstance(obj, dict):
        return {key: clean_property_data(value) for key, value in obj.items()}
    elif isinstance(obj, list):
        return [clean_property_data(item) for item in obj]
    else:
        return clean_data_value(obj)

def process_property_data(data):
    """Process and enhance property data for better visualization"""
    properties = data.get("results", [])
    
    processed_properties = []
    for prop in properties:
        # Calculate price per square meter if land size is available
        price_per_sqm = None
        land_size = prop.get("attributes", {}).get("land_size")
        if land_size and land_size != "None" and prop.get("price"):
            try:
                land_size_num = float(str(land_size).replace(" m²", "").replace("m²", ""))
                if land_size_num > 0:
                    price_per_sqm = round(prop["price"] / land_size_num, 2)
            except (ValueError, TypeError):
                pass
        
        # Format listing date
        listing_date = prop.get("listing_date")
        formatted_date = None
        if listing_date:
            try:
                date_obj = datetime.strptime(listing_date, "%Y-%m-%d")
                formatted_date = date_obj.strftime("%B %d, %Y")
            except ValueError:
                formatted_date = listing_date
        
        # Extract key features
        attributes = prop.get("attributes", {})
        bedrooms = attributes.get("bedrooms")
        bathrooms = attributes.get("bathrooms")
        garage_spaces = attributes.get("garage_spaces")
        
        # Create a feature summary
        features = []
        if bedrooms:
            features.append(f"{bedrooms} bed")
        if bathrooms:
            features.append(f"{bathrooms} bath")
        if garage_spaces:
            features.append(f"{garage_spaces} car")
        
        processed_prop = {
            **prop,
            "price_per_sqm": price_per_sqm,
            "formatted_date": formatted_date,
            "feature_summary": " | ".join(features) if features else "Features not specified",
            "short_description": (prop.get("attributes", {}).get("description", "")[:200] + "...") 
                               if len(prop.get("attributes", {}).get("description", "")) > 200 
                               else prop.get("attributes", {}).get("description", "")
        }
        
        # Clean the processed property data to remove NaN values
        cleaned_prop = clean_property_data(processed_prop)
        processed_properties.append(cleaned_prop)
    
    return processed_properties

def get_market_insights(properties):
    """Generate market insights from property data"""
    if not properties:
        return {}
    
    prices = [p["price"] for p in properties if p.get("price")]
    bedrooms = [p.get("attributes", {}).get("bedrooms") for p in properties if p.get("attributes", {}).get("bedrooms")]
    land_sizes = []
    
    for p in properties:
        land_size = p.get("attributes", {}).get("land_size")
        if land_size and land_size != "None":
            try:
                land_size_num = float(str(land_size).replace(" m²", "").replace("m²", ""))
                land_sizes.append(land_size_num)
            except (ValueError, TypeError):
                pass
    
    insights = {
        "total_properties": len(properties),
        "avg_price": round(sum(prices) / len(prices)) if prices else 0,
        "min_price": min(prices) if prices else 0,
        "max_price": max(prices) if prices else 0,
        "avg_bedrooms": round(sum(bedrooms) / len(bedrooms), 1) if bedrooms else 0,
        "avg_land_size": round(sum(land_sizes) / len(land_sizes)) if land_sizes else 0,
        "property_types": {}
    }
    
    # Count property types
    for prop in properties:
        prop_type = prop.get("property_type", "Unknown")
        insights["property_types"][prop_type] = insights["property_types"].get(prop_type, 0) + 1
    
    return insights

@app.route('/')
def index():
    """Serve the main dashboard page"""
    return render_template('index.html')

@app.route('/api/test')
def test_api():
    """Test endpoint to verify API is working"""
    return jsonify({
        "status": "API is working",
        "timestamp": datetime.now().isoformat(),
        "test_data": {
            "message": "Backend is running correctly"
        }
    })

@app.route('/api/properties')
def get_properties():
    """API endpoint to get property data"""
    try:
        suburb = request.args.get('suburb', 'Belmont North')
        print(f"API endpoint called for suburb: {suburb}")
        
        # Fetch raw data
        raw_data = fetch_property_data(suburb)
        
        # Process the data
        properties = process_property_data(raw_data)
        
        # Generate insights
        insights = get_market_insights(properties)
        
        response_data = {
            "properties": properties,
            "insights": insights,
            "suburb": suburb,
            "success": True
        }
        
        print(f"Returning {len(properties)} properties for {suburb}")
        return jsonify(response_data)
        
    except Exception as e:
        print(f"Error in get_properties endpoint: {e}")
        return jsonify({
            "error": str(e),
            "properties": [],
            "insights": {},
            "suburb": suburb,
            "success": False
        }), 500

@app.route('/api/property/<gnaf_pid>')
def get_property_detail(gnaf_pid):
    """Get detailed information for a specific property"""
    suburb = request.args.get('suburb', 'Belmont North')
    raw_data = fetch_property_data(suburb)
    properties = process_property_data(raw_data)
    
    property_detail = next((p for p in properties if p.get("gnaf_pid") == gnaf_pid), None)
    
    if property_detail:
        return jsonify(property_detail)
    else:
        return jsonify({"error": "Property not found"}), 404

if __name__ == '__main__':
    app.run(debug=True, host='0.0.0.0', port=5000)
