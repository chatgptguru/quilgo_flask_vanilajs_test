// Property Dashboard Application
class PropertyDashboard {
    constructor() {
        this.properties = [];
        this.filteredProperties = [];
        this.insights = {};
        this.currentSuburb = 'Belmont North';
        this.isListView = false;
        
        this.init();
    }
    
    init() {
        this.bindEvents();
        this.loadProperties();
    }
    
    bindEvents() {
        // Search functionality
        document.getElementById('searchBtn').addEventListener('click', () => {
            this.searchSuburb();
        });
        
        document.getElementById('suburbSearch').addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                this.searchSuburb();
            }
        });
        
        // Filter events
        document.getElementById('propertyTypeFilter').addEventListener('change', () => {
            this.applyFilters();
        });
        
        document.getElementById('priceRangeFilter').addEventListener('change', () => {
            this.applyFilters();
        });
        
        document.getElementById('bedroomFilter').addEventListener('change', () => {
            this.applyFilters();
        });
        
        document.getElementById('sortBy').addEventListener('change', () => {
            this.applyFilters();
        });
        
        // View toggle
        document.getElementById('gridViewBtn').addEventListener('click', () => {
            this.setGridView();
        });
        
        document.getElementById('listViewBtn').addEventListener('click', () => {
            this.setListView();
        });
        
        // Modal events
        document.querySelector('.close').addEventListener('click', () => {
            this.closeModal();
        });
        
        window.addEventListener('click', (e) => {
            if (e.target === document.getElementById('propertyModal')) {
                this.closeModal();
            }
        });
    }
    
    async loadProperties() {
        this.showLoading(true);
        
        try {
            console.log(`Loading properties for: ${this.currentSuburb}`);
            const response = await fetch(`/api/properties?suburb=${encodeURIComponent(this.currentSuburb)}`);
            
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            
            const data = await response.json();
            console.log('Received data:', data);
            
            if (data.error) {
                throw new Error(data.error);
            }
            
            this.properties = data.properties || [];
            this.insights = data.insights || {};
            this.filteredProperties = [...this.properties];
            
            console.log(`Loaded ${this.properties.length} properties`);
            
            this.updateInsights();
            this.updatePropertyTypeFilter();
            this.renderProperties();
            this.renderPriceChart();
            
        } catch (error) {
            console.error('Error loading properties:', error);
            this.showError(`Failed to load property data: ${error.message}. Please check the console for more details.`);
        } finally {
            this.showLoading(false);
        }
    }
    
    searchSuburb() {
        const suburb = document.getElementById('suburbSearch').value.trim();
        if (suburb && suburb !== this.currentSuburb) {
            this.currentSuburb = suburb;
            this.loadProperties();
        }
    }
    
    updateInsights() {
        document.getElementById('totalProperties').textContent = this.insights.total_properties || 0;
        document.getElementById('avgPrice').textContent = this.formatPrice(this.insights.avg_price || 0);
        document.getElementById('avgBedrooms').textContent = this.insights.avg_bedrooms || 0;
        document.getElementById('avgLandSize').textContent = `${this.insights.avg_land_size || 0} m²`;
    }
    
    updatePropertyTypeFilter() {
        const select = document.getElementById('propertyTypeFilter');
        const currentValue = select.value;
        
        // Clear existing options except "All Types"
        select.innerHTML = '<option value="">All Types</option>';
        
        // Add property types from insights
        Object.keys(this.insights.property_types || {}).forEach(type => {
            const option = document.createElement('option');
            option.value = type;
            option.textContent = `${type} (${this.insights.property_types[type]})`;
            select.appendChild(option);
        });
        
        // Restore previous selection if still valid
        if (currentValue) {
            select.value = currentValue;
        }
    }
    
    applyFilters() {
        let filtered = [...this.properties];
        
        // Property type filter
        const propertyType = document.getElementById('propertyTypeFilter').value;
        if (propertyType) {
            filtered = filtered.filter(p => p.property_type === propertyType);
        }
        
        // Price range filter
        const priceRange = document.getElementById('priceRangeFilter').value;
        if (priceRange) {
            const [min, max] = priceRange.split('-').map(Number);
            filtered = filtered.filter(p => {
                const price = p.price || 0;
                return price >= min && price <= max;
            });
        }
        
        // Bedroom filter
        const bedrooms = document.getElementById('bedroomFilter').value;
        if (bedrooms) {
            const minBedrooms = parseInt(bedrooms);
            filtered = filtered.filter(p => {
                const propBedrooms = p.attributes?.bedrooms;
                return propBedrooms !== null && propBedrooms !== undefined && propBedrooms >= minBedrooms;
            });
        }
        
        // Sort
        const sortBy = document.getElementById('sortBy').value;
        this.sortProperties(filtered, sortBy);
        
        this.filteredProperties = filtered;
        this.renderProperties();
    }
    
    sortProperties(properties, sortBy) {
        const [field, direction] = sortBy.split('-');
        
        properties.sort((a, b) => {
            let aValue, bValue;
            
            switch (field) {
                case 'price':
                    aValue = a.price || 0;
                    bValue = b.price || 0;
                    break;
                case 'bedrooms':
                    aValue = a.attributes?.bedrooms ?? 0;
                    bValue = b.attributes?.bedrooms ?? 0;
                    break;
                case 'land_size':
                    aValue = this.parseLandSize(a.attributes?.land_size) || 0;
                    bValue = this.parseLandSize(b.attributes?.land_size) || 0;
                    break;
                case 'listing_date':
                    aValue = new Date(a.listing_date || 0);
                    bValue = new Date(b.listing_date || 0);
                    break;
                default:
                    return 0;
            }
            
            if (direction === 'asc') {
                return aValue - bValue;
            } else {
                return bValue - aValue;
            }
        });
    }
    
    renderProperties() {
        const grid = document.getElementById('propertiesGrid');
        grid.innerHTML = '';
        
        if (this.filteredProperties.length === 0) {
            grid.innerHTML = `
                <div style="grid-column: 1 / -1; text-align: center; padding: 50px; color: #666;">
                    <i class="fas fa-search" style="font-size: 3rem; margin-bottom: 20px; opacity: 0.5;"></i>
                    <h3>No properties found</h3>
                    <p>Try adjusting your search criteria or filters.</p>
                </div>
            `;
            return;
        }
        
        this.filteredProperties.forEach((property, index) => {
            const card = this.createPropertyCard(property);
            card.style.animationDelay = `${index * 0.1}s`;
            card.classList.add('fade-in');
            grid.appendChild(card);
        });
    }
    
    createPropertyCard(property) {
        const card = document.createElement('div');
        card.className = 'property-card';
        card.addEventListener('click', () => this.showPropertyDetail(property));
        
        const attributes = property.attributes || {};
        const features = [];
        
        if (attributes.bedrooms && attributes.bedrooms !== null) features.push(`<span class="feature-item"><i class="fas fa-bed"></i> ${attributes.bedrooms} bed</span>`);
        if (attributes.bathrooms && attributes.bathrooms !== null) features.push(`<span class="feature-item"><i class="fas fa-bath"></i> ${attributes.bathrooms} bath</span>`);
        if (attributes.garage_spaces && attributes.garage_spaces !== null) features.push(`<span class="feature-item"><i class="fas fa-car"></i> ${attributes.garage_spaces} car</span>`);
        if (attributes.land_size && attributes.land_size !== 'None' && attributes.land_size !== null) {
            features.push(`<span class="feature-item"><i class="fas fa-ruler-combined"></i> ${attributes.land_size}${attributes.land_size.toString().includes('m²') ? '' : ' m²'}</span>`);
        }
        
        card.innerHTML = `
            <div class="property-header">
                <div class="property-price">${this.formatPrice(property.price)}</div>
                <div class="property-address">${property.area_name}</div>
            </div>
            <div class="property-content">
                <div class="property-features">
                    ${features.join('')}
                </div>
                <div class="property-description">
                    ${property.short_description || 'No description available.'}
                </div>
                <div class="property-meta">
                    <span class="property-type">${property.property_type}</span>
                    <span class="listing-date">${property.formatted_date || 'Date not available'}</span>
                </div>
            </div>
        `;
        
        return card;
    }
    
    showPropertyDetail(property) {
        const modal = document.getElementById('propertyModal');
        const content = document.getElementById('modalContent');
        
        const attributes = property.attributes || {};
        const features = [];
        
        if (attributes.bedrooms && attributes.bedrooms !== null) features.push(`<div class="detail-feature"><i class="fas fa-bed"></i><span>${attributes.bedrooms} Bedrooms</span></div>`);
        if (attributes.bathrooms && attributes.bathrooms !== null) features.push(`<div class="detail-feature"><i class="fas fa-bath"></i><span>${attributes.bathrooms} Bathrooms</span></div>`);
        if (attributes.garage_spaces && attributes.garage_spaces !== null) features.push(`<div class="detail-feature"><i class="fas fa-car"></i><span>${attributes.garage_spaces} Garage</span></div>`);
        
        const stats = [];
        if (attributes.land_size && attributes.land_size !== 'None' && attributes.land_size !== null) {
            stats.push(`<div class="stat-item"><div class="stat-value">${attributes.land_size}${attributes.land_size.toString().includes('m²') ? '' : ' m²'}</div><div class="stat-label">Land Size</div></div>`);
        }
        if (attributes.building_size && attributes.building_size !== 'None' && attributes.building_size !== null) {
            stats.push(`<div class="stat-item"><div class="stat-value">${attributes.building_size} m²</div><div class="stat-label">Building Size</div></div>`);
        }
        if (property.price_per_sqm) {
            stats.push(`<div class="stat-item"><div class="stat-value">$${property.price_per_sqm}/m²</div><div class="stat-label">Price per m²</div></div>`);
        }
        stats.push(`<div class="stat-item"><div class="stat-value">${property.property_type}</div><div class="stat-label">Property Type</div></div>`);
        
        content.innerHTML = `
            <div class="property-detail">
                <div class="property-detail-header">
                    <div class="property-detail-price">${this.formatPrice(property.price)}</div>
                    <div class="property-detail-address">${property.area_name}</div>
                    <div class="property-detail-features">
                        ${features.join('')}
                    </div>
                </div>
                <div class="property-detail-body">
                    <div class="detail-section">
                        <h3><i class="fas fa-chart-bar"></i>Property Statistics</h3>
                        <div class="property-stats">
                            ${stats.join('')}
                        </div>
                    </div>
                    <div class="detail-section">
                        <h3><i class="fas fa-info-circle"></i>Description</h3>
                        <p style="line-height: 1.6; color: #666;">${attributes.description || 'No description available.'}</p>
                    </div>
                    <div class="detail-section">
                        <h3><i class="fas fa-calendar-alt"></i>Listing Information</h3>
                        <p><strong>Listed:</strong> ${property.formatted_date || 'Date not available'}</p>
                        <p><strong>Property ID:</strong> ${property.gnaf_pid}</p>
                        ${property.coordinates ? `<p><strong>Coordinates:</strong> ${property.coordinates.latitude.toFixed(6)}, ${property.coordinates.longitude.toFixed(6)}</p>` : ''}
                    </div>
                </div>
            </div>
        `;
        
        modal.style.display = 'block';
        document.body.style.overflow = 'hidden';
    }
    
    closeModal() {
        document.getElementById('propertyModal').style.display = 'none';
        document.body.style.overflow = 'auto';
    }
    
    renderPriceChart() {
        const chartContainer = document.getElementById('priceChart');
        chartContainer.innerHTML = '';
        
        if (this.properties.length === 0) return;
        
        // Create price ranges
        const ranges = [
            { label: 'Under $800k', min: 0, max: 800000 },
            { label: '$800k-$1.2M', min: 800000, max: 1200000 },
            { label: '$1.2M-$1.6M', min: 1200000, max: 1600000 },
            { label: 'Above $1.6M', min: 1600000, max: Infinity }
        ];
        
        const counts = ranges.map(range => {
            return this.properties.filter(p => {
                const price = p.price || 0;
                return price >= range.min && price < range.max;
            }).length;
        });
        
        const maxCount = Math.max(...counts);
        
        ranges.forEach((range, index) => {
            const count = counts[index];
            const height = maxCount > 0 ? (count / maxCount) * 100 : 0;
            
            const bar = document.createElement('div');
            bar.className = 'price-bar';
            bar.style.height = `${height}%`;
            bar.innerHTML = `
                <div class="price-bar-value">${count}</div>
                <div class="price-bar-label">${range.label}</div>
            `;
            
            bar.addEventListener('click', () => {
                // Filter properties by this price range
                const priceFilter = document.getElementById('priceRangeFilter');
                if (range.min === 0) priceFilter.value = '0-800000';
                else if (range.min === 800000) priceFilter.value = '800000-1200000';
                else if (range.min === 1200000) priceFilter.value = '1200000-1600000';
                else priceFilter.value = '1600000-999999999';
                
                this.applyFilters();
            });
            
            chartContainer.appendChild(bar);
        });
    }
    
    setGridView() {
        this.isListView = false;
        document.getElementById('propertiesGrid').classList.remove('list-view');
        document.getElementById('gridViewBtn').classList.add('active');
        document.getElementById('listViewBtn').classList.remove('active');
    }
    
    setListView() {
        this.isListView = true;
        document.getElementById('propertiesGrid').classList.add('list-view');
        document.getElementById('listViewBtn').classList.add('active');
        document.getElementById('gridViewBtn').classList.remove('active');
    }
    
    showLoading(show) {
        const spinner = document.getElementById('loadingSpinner');
        const sections = ['insightsSection', 'propertiesGrid'];
        
        if (show) {
            spinner.style.display = 'block';
            sections.forEach(id => {
                const element = document.getElementById(id);
                if (element) element.style.opacity = '0.5';
            });
        } else {
            spinner.style.display = 'none';
            sections.forEach(id => {
                const element = document.getElementById(id);
                if (element) element.style.opacity = '1';
            });
        }
    }
    
    showError(message) {
        const grid = document.getElementById('propertiesGrid');
        grid.innerHTML = `
            <div style="grid-column: 1 / -1; text-align: center; padding: 50px; color: #e74c3c;">
                <i class="fas fa-exclamation-triangle" style="font-size: 3rem; margin-bottom: 20px;"></i>
                <h3>Error</h3>
                <p>${message}</p>
            </div>
        `;
    }
    
    formatPrice(price) {
        if (!price) return 'Price on request';
        
        if (price >= 1000000) {
            return `$${(price / 1000000).toFixed(1)}M`;
        } else if (price >= 1000) {
            return `$${(price / 1000).toFixed(0)}k`;
        } else {
            return `$${price.toLocaleString()}`;
        }
    }
    
    parseLandSize(landSize) {
        if (!landSize || landSize === 'None') return 0;
        const match = String(landSize).match(/[\d.]+/);
        return match ? parseFloat(match[0]) : 0;
    }
}

// Initialize the dashboard when the page loads
document.addEventListener('DOMContentLoaded', () => {
    new PropertyDashboard();
});
