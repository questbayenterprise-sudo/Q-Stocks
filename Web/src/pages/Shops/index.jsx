import React, { useState, useEffect, useMemo } from 'react';
import { LayoutGrid, List, Search, Filter, Plus, Loader2, Store, Check } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import ShopCard from './components/ShopCard';
import { fetchShops, deleteShop } from '../../api/shopApi';

const MyShopListPage = () => {
  const [shops, setShops] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isGridView, setIsGridView] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  // FILTER STATES
  const [showFilters, setShowFilter] = useState(false);
  const [filterLoading, setFilterLoading] = useState(false);
  const [activeFilters, setActiveFilters] = useState({
    status: 'all', // all, active, inactive
    sortBy: 'name' // name, newest
  });

  const navigate = useNavigate();
  const user = JSON.parse(localStorage.getItem('user') || '{}');
  const userRole = (user?.UserType || user?.userType_id || '').toString().toLowerCase();
  const canAddShop = ['admin', 'owner', 'manager', 'store manager'].includes(userRole);

  const loadData = async () => {
    if (!user?.id) {
      navigate('/');
      return;
    }
    try {
      setLoading(true);
      const data = await fetchShops(user.id, user.UserType || user.userType_id);
      setShops(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // LOADER LOGIC FOR FILTERS
  const handleToggleFilters = () => {
    if (!showFilters) {
      setFilterLoading(true);
      setTimeout(() => {
        setFilterLoading(false);
        setShowFilter(true);
      }, 500);
    } else {
      setShowFilter(false);
    }
  };

  const handleDelete = async (id) => {
    if (window.confirm('Are you sure you want to deactivate this branch?')) {
      await deleteShop(id);
      loadData();
    }
  };

  // ADVANCED FILTERING LOGIC
  const filteredShops = useMemo(() => {
    const q = searchQuery.toLowerCase();
    let items = shops.filter(
      (s) =>
        (s.name || '').toLowerCase().includes(q) ||
        (s.location || '').toLowerCase().includes(q) ||
        (s.legal_name || '').toLowerCase().includes(q) ||
        (s.gstin || '').toLowerCase().includes(q)
    );

    if (activeFilters.status !== 'all') {
      const isActive = activeFilters.status === 'active';
      items = items.filter((s) => s.is_active === isActive);
    }

    if (activeFilters.sortBy === 'name') {
      items.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
    } else if (activeFilters.sortBy === 'newest') {
      items.sort((a, b) => b.id - a.id);
    }

    return items;
  }, [shops, searchQuery, activeFilters]);

  return (
    <div className="min-h-screen bg-app-bg p-4 md:p-8 lg:p-10 transition-colors duration-300">
      {/* Header Section */}
      <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-6 mb-8">
        <div>
          <h1 className="text-3xl font-black text-text-h tracking-tight leading-tight">
            Shop Network
          </h1>
          <p className="text-text-m font-medium mt-1">
            Manage and monitor all showroom &amp; service branches.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => setIsGridView(!isGridView)}
            className="p-3 bg-card-bg border border-v-border rounded-2xl text-text-m hover:bg-app-bg transition-all shadow-sm"
            title={isGridView ? 'Switch to List View' : 'Switch to Grid View'}
          >
            {isGridView ? <List size={20} /> : <LayoutGrid size={20} />}
          </button>

          {canAddShop && (
            <button
              onClick={() => navigate('/shops/add')}
              className="flex items-center gap-2 bg-q-green hover:bg-q-green-dark text-white px-6 py-3 rounded-2xl font-bold shadow-lg shadow-q-green/20 transition-all active:scale-95"
            >
              <Plus size={20} />
              <span className="hidden sm:inline">ADD BRANCH</span>
            </button>
          )}
        </div>
      </div>

      {/* Search & Filter Bar */}
      <div className="max-w-7xl mx-auto mb-6">
        <div className="flex flex-wrap gap-4">
          <div className="flex-1 relative group">
            <Search
              className="absolute left-4 top-1/2 -translate-y-1/2 text-text-m"
              size={18}
            />
            <input
              type="text"
              placeholder="Search branch name, area, or GSTIN..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-12 pr-4 py-4 bg-card-bg border-2 border-v-border rounded-2xl outline-none focus:border-q-green transition-all font-medium text-text-h shadow-sm"
            />
          </div>

          <button
            onClick={handleToggleFilters}
            disabled={filterLoading}
            className={`px-6 rounded-2xl border-2 flex items-center gap-2 font-black text-xs tracking-widest transition-all active:scale-95 min-w-[140px] justify-center ${
              showFilters
                ? 'bg-q-green border-q-green text-white shadow-lg shadow-q-green/20'
                : 'bg-card-bg border-v-border text-text-m hover:bg-app-bg'
            }`}
          >
            {filterLoading ? (
              <Loader2 size={16} className="animate-spin" />
            ) : (
              <Filter size={16} />
            )}
            <span>{showFilters ? 'CLOSE' : 'FILTERS'}</span>
          </button>
        </div>

        {/* EXPANDABLE FILTER PANEL */}
        {showFilters && (
          <div className="mt-4 p-6 bg-card-bg border border-v-border rounded-[2rem] shadow-xl animate-in slide-in-from-top-4 duration-300">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div>
                <p className="text-[10px] font-black text-text-m uppercase tracking-widest mb-4">
                  Shop Status
                </p>
                <div className="flex gap-2">
                  {['all', 'active', 'inactive'].map((status) => (
                    <button
                      key={status}
                      onClick={() =>
                        setActiveFilters((prev) => ({ ...prev, status }))
                      }
                      className={`px-4 py-2 rounded-xl text-xs font-bold uppercase transition-all ${
                        activeFilters.status === status
                          ? 'bg-q-green text-white'
                          : 'bg-app-bg text-text-m border border-v-border'
                      }`}
                    >
                      {status}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="text-[10px] font-black text-text-m uppercase tracking-widest mb-4">
                  Sort By
                </p>
                <div className="flex gap-2">
                  {[
                    { id: 'name', label: 'Alphabetical' },
                    { id: 'newest', label: 'Newest First' },
                  ].map((option) => (
                    <button
                      key={option.id}
                      onClick={() =>
                        setActiveFilters((prev) => ({ ...prev, sortBy: option.id }))
                      }
                      className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
                        activeFilters.sortBy === option.id
                          ? 'bg-text-h text-card-bg'
                          : 'bg-app-bg text-text-m border border-v-border'
                      }`}
                    >
                      {activeFilters.sortBy === option.id && <Check size={14} />}
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Content Area */}
      <div className="max-w-7xl mx-auto">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20">
            <Loader2 className="w-10 h-10 text-q-green animate-spin mb-4" />
            <p className="font-bold text-text-m uppercase tracking-widest text-[10px]">
              Fetching Branches...
            </p>
          </div>
        ) : filteredShops.length > 0 ? (
          <div
            className={`grid gap-6 ${
              isGridView ? 'grid-cols-1 md:grid-cols-2 xl:grid-cols-3' : 'grid-cols-1'
            }`}
          >
            {filteredShops.map((shop) => (
              <ShopCard
                key={shop.id}
                shop={shop}
                isGrid={isGridView}
                onDelete={handleDelete}
              />
            ))}
          </div>
        ) : (
          <div className="text-center py-20 bg-card-bg rounded-[3rem] border-2 border-dashed border-v-border transition-colors duration-300">
            <Store size={64} className="mx-auto text-text-m opacity-20 mb-4" />
            <h3 className="text-xl font-bold text-text-m opacity-50 uppercase tracking-widest">
              No branches found
            </h3>
            <p className="text-text-m/40 text-sm mt-1">
              Try adjusting your filters or search.
            </p>
            {(activeFilters.status !== 'all' || searchQuery) && (
              <button
                onClick={() => {
                  setActiveFilters({ status: 'all', sortBy: 'name' });
                  setSearchQuery('');
                }}
                className="mt-6 text-q-green font-black text-xs uppercase tracking-widest hover:underline"
              >
                Clear All Filters
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default MyShopListPage;