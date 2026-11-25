'use client';

import React, { useState, useEffect, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import JobCard from '@/components/JobCard';
import FilterSidebar from '@/components/FilterSidebar';
import ApplyModal from '@/components/ApplyModal';
import { Job } from '@/types/job';
import { apiFetch } from '@/lib/api';
import { BackendVacancy, mapVacancyToJob } from '@/lib/vacancy-mapper';
import { Search, MapPin, SlidersHorizontal, ArrowUpDown, X, Loader2 } from 'lucide-react';

function JobsContent() {
  const searchParams = useSearchParams();

  // Search & Filter State
  const [searchQuery, setSearchQuery] = useState(searchParams.get('q') || '');
  const [selectedQualification, setSelectedQualification] = useState(searchParams.get('qualification') || '');
  const [selectedSoftware, setSelectedSoftware] = useState(searchParams.get('software') || '');
  const [selectedCategory, setSelectedCategory] = useState(searchParams.get('category') || '');
  const [selectedCity, setSelectedCity] = useState(searchParams.get('city') || '');
  const [selectedWorkMode, setSelectedWorkMode] = useState(searchParams.get('workMode') || '');
  const [selectedMinSalary, setSelectedMinSalary] = useState(searchParams.get('minSalary') || '');
  const [sortBy, setSortBy] = useState<'newest' | 'salary'>('newest');

  // Mobile filter drawer state
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);

  // Apply Modal state
  const [activeJobForApply, setActiveJobForApply] = useState<Job | null>(null);

  // Jobs data
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);

  // Sync state if searchParams change
  useEffect(() => {
    if (searchParams.get('qualification')) setSelectedQualification(searchParams.get('qualification') || '');
    if (searchParams.get('software')) setSelectedSoftware(searchParams.get('software') || '');
    if (searchParams.get('category')) setSelectedCategory(searchParams.get('category') || '');
    if (searchParams.get('city')) setSelectedCity(searchParams.get('city') || '');
    if (searchParams.get('workMode')) setSelectedWorkMode(searchParams.get('workMode') || '');
  }, [searchParams]);

  // Fetch jobs from API
  const fetchJobs = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (searchQuery) params.append('q', searchQuery);
      if (selectedSoftware) params.append('software', selectedSoftware);
      if (selectedCategory) params.append('category', selectedCategory);
      if (selectedCity) params.append('district', selectedCity);
      if (selectedMinSalary) params.append('salaryMin', selectedMinSalary);

      const payload = await apiFetch<{ data: BackendVacancy[] }>(
        `/api/vacancies?${params.toString()}`,
      );
      let list: Job[] = (payload.data || []).map(mapVacancyToJob);
      if (selectedQualification) {
        list = list.filter((j) =>
          j.qualifications.some((q) =>
            q.toLowerCase().includes(selectedQualification.toLowerCase()),
          ),
        );
      }
      if (sortBy === 'salary') {
        list = [...list].sort((a, b) => b.salaryMaxLPA - a.salaryMaxLPA);
      } else {
        list = [...list].sort(
          (a, b) => new Date(b.postedAt).getTime() - new Date(a.postedAt).getTime(),
        );
      }
      setJobs(list);
    } catch (err) {
      console.error('Failed to load jobs:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchJobs();
    }, 150);
    return () => clearTimeout(timer);
  }, [
    searchQuery,
    selectedQualification,
    selectedSoftware,
    selectedCategory,
    selectedCity,
    selectedWorkMode,
    selectedMinSalary,
    sortBy,
  ]);

  const handleResetFilters = () => {
    setSearchQuery('');
    setSelectedQualification('');
    setSelectedSoftware('');
    setSelectedCategory('');
    setSelectedCity('');
    setSelectedWorkMode('');
    setSelectedMinSalary('');
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Navbar />

      {/* Top Search Banner */}
      <div className="bg-slate-900 border-b border-slate-800 text-white py-8 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto space-y-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Accountant Industry Job Openings
            </h1>
            <p className="text-sm text-slate-400 mt-1">
              Explore Junior Accountant, Senior Accountant, Tally Prime, and AP/AR positions across companies in India.
            </p>
          </div>

          {/* Search Inputs */}
          <div className="bg-white rounded-2xl p-2 shadow-lg flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <div className="flex-1 flex items-center gap-2 px-3 py-2 text-slate-800">
              <Search className="w-5 h-5 text-slate-400 shrink-0" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search job title, skills (Tally, GST, BRS, Invoicing), or company..."
                className="w-full text-sm font-medium focus:outline-none placeholder-slate-400 text-slate-900"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="p-1 rounded-full hover:bg-slate-100 text-slate-400"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="h-8 w-px bg-slate-200 hidden sm:block"></div>

            <div className="flex items-center gap-2 px-3 py-2 text-slate-800 sm:w-60">
              <MapPin className="w-5 h-5 text-slate-400 shrink-0" />
              <select
                value={selectedCity}
                onChange={(e) => setSelectedCity(e.target.value)}
                className="w-full text-sm font-medium focus:outline-none bg-transparent text-slate-900"
              >
                <option value="">All Indian Cities</option>
                <option value="Mumbai">Mumbai</option>
                <option value="Delhi NCR">Delhi NCR</option>
                <option value="Bengaluru">Bengaluru</option>
                <option value="Chennai">Chennai</option>
                <option value="Hyderabad">Hyderabad</option>
                <option value="Pune">Pune</option>
                <option value="Ahmedabad">Ahmedabad</option>
              </select>
            </div>

            <button
              onClick={() => fetchJobs()}
              className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm rounded-xl transition-colors shadow-sm"
            >
              Search
            </button>
          </div>
        </div>
      </div>

      {/* Main Container */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex-1 w-full">
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
          
          {/* Desktop Filter Sidebar */}
          <div className="hidden lg:block lg:col-span-1">
            <FilterSidebar
              selectedQualification={selectedQualification}
              onSelectQualification={setSelectedQualification}
              selectedSoftware={selectedSoftware}
              onSelectSoftware={setSelectedSoftware}
              selectedCategory={selectedCategory}
              onSelectCategory={setSelectedCategory}
              selectedCity={selectedCity}
              onSelectCity={setSelectedCity}
              selectedWorkMode={selectedWorkMode}
              onSelectWorkMode={setSelectedWorkMode}
              selectedMinSalary={selectedMinSalary}
              onSelectMinSalary={setSelectedMinSalary}
              onResetFilters={handleResetFilters}
            />
          </div>

          {/* Job Listings Column */}
          <div className="lg:col-span-3 space-y-4">
            
            {/* Action Bar (Result Count & Sort & Mobile Filter Toggle) */}
            <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200">
              <div className="text-sm font-medium text-slate-700">
                Found <span className="font-bold text-slate-900">{jobs.length}</span> accounting opportunities
              </div>

              <div className="flex items-center gap-3">
                {/* Mobile Filter Toggle */}
                <button
                  onClick={() => setMobileFilterOpen(true)}
                  className="lg:hidden inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  Filters
                </button>

                {/* Sort dropdown */}
                <div className="flex items-center gap-1 text-xs text-slate-600">
                  <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
                  <span className="hidden sm:inline">Sort:</span>
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as any)}
                    className="bg-transparent font-semibold text-slate-800 text-xs focus:outline-none cursor-pointer"
                  >
                    <option value="newest">Most Recent</option>
                    <option value="salary">Highest CTC</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Active Filter Chips */}
            {(selectedQualification || selectedSoftware || selectedCategory || selectedCity || selectedWorkMode || selectedMinSalary) && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <span className="text-xs font-medium text-slate-500">Active Filters:</span>
                {selectedQualification && (
                  <span className="inline-flex items-center gap-1 text-xs bg-blue-50 text-blue-800 border border-blue-200 px-2 py-0.5 rounded-full">
                    {selectedQualification}
                    <button onClick={() => setSelectedQualification('')}><X className="w-3 h-3" /></button>
                  </span>
                )}
                {selectedSoftware && (
                  <span className="inline-flex items-center gap-1 text-xs bg-emerald-50 text-emerald-800 border border-emerald-200 px-2 py-0.5 rounded-full">
                    {selectedSoftware}
                    <button onClick={() => setSelectedSoftware('')}><X className="w-3 h-3" /></button>
                  </span>
                )}
                {selectedCategory && (
                  <span className="inline-flex items-center gap-1 text-xs bg-indigo-50 text-indigo-800 border border-indigo-200 px-2 py-0.5 rounded-full">
                    {selectedCategory}
                    <button onClick={() => setSelectedCategory('')}><X className="w-3 h-3" /></button>
                  </span>
                )}
                {selectedCity && (
                  <span className="inline-flex items-center gap-1 text-xs bg-slate-100 text-slate-800 border border-slate-200 px-2 py-0.5 rounded-full">
                    {selectedCity}
                    <button onClick={() => setSelectedCity('')}><X className="w-3 h-3" /></button>
                  </span>
                )}
                {selectedWorkMode && (
                  <span className="inline-flex items-center gap-1 text-xs bg-slate-100 text-slate-800 border border-slate-200 px-2 py-0.5 rounded-full">
                    {selectedWorkMode}
                    <button onClick={() => setSelectedWorkMode('')}><X className="w-3 h-3" /></button>
                  </span>
                )}
                {selectedMinSalary && (
                  <span className="inline-flex items-center gap-1 text-xs bg-amber-50 text-amber-800 border border-amber-200 px-2 py-0.5 rounded-full">
                    Min ₹{selectedMinSalary} LPA
                    <button onClick={() => setSelectedMinSalary('')}><X className="w-3 h-3" /></button>
                  </span>
                )}
                <button
                  onClick={handleResetFilters}
                  className="text-xs text-rose-600 hover:text-rose-700 font-semibold underline ml-1"
                >
                  Clear All
                </button>
              </div>
            )}

            {/* List */}
            {loading ? (
              <div className="py-20 text-center flex flex-col items-center justify-center space-y-3">
                <Loader2 className="w-8 h-8 text-emerald-600 animate-spin" />
                <p className="text-sm text-slate-500">Loading accounting positions...</p>
              </div>
            ) : jobs.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-4">
                <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                  <Search className="w-6 h-6" />
                </div>
                <h3 className="text-base font-bold text-slate-800">No matching jobs found</h3>
                <p className="text-xs text-slate-500 max-w-sm mx-auto">
                  Try adjusting your software skills, qualifications, or location filters to see more results.
                </p>
                <button
                  onClick={handleResetFilters}
                  className="px-4 py-2 text-xs font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-lg"
                >
                  Reset All Filters
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {jobs.map((job) => (
                  <JobCard
                    key={job.id}
                    job={job}
                    onApplyClick={(j) => setActiveJobForApply(j)}
                  />
                ))}
              </div>
            )}

          </div>

        </div>
      </div>

      {/* Mobile Filter Modal */}
      {mobileFilterOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex justify-end">
          <div className="w-full max-w-sm bg-white h-full overflow-y-auto p-4 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b">
              <span className="font-bold text-slate-900 text-sm">Filters</span>
              <button onClick={() => setMobileFilterOpen(false)} className="p-1 text-slate-500">
                <X className="w-5 h-5" />
              </button>
            </div>
            <FilterSidebar
              selectedQualification={selectedQualification}
              onSelectQualification={(val) => {
                setSelectedQualification(val);
                setMobileFilterOpen(false);
              }}
              selectedSoftware={selectedSoftware}
              onSelectSoftware={(val) => {
                setSelectedSoftware(val);
                setMobileFilterOpen(false);
              }}
              selectedCategory={selectedCategory}
              onSelectCategory={(val) => {
                setSelectedCategory(val);
                setMobileFilterOpen(false);
              }}
              selectedCity={selectedCity}
              onSelectCity={(val) => {
                setSelectedCity(val);
                setMobileFilterOpen(false);
              }}
              selectedWorkMode={selectedWorkMode}
              onSelectWorkMode={(val) => {
                setSelectedWorkMode(val);
                setMobileFilterOpen(false);
              }}
              selectedMinSalary={selectedMinSalary}
              onSelectMinSalary={(val) => {
                setSelectedMinSalary(val);
                setMobileFilterOpen(false);
              }}
              onResetFilters={() => {
                handleResetFilters();
                setMobileFilterOpen(false);
              }}
            />
          </div>
        </div>
      )}

      {/* Apply Modal */}
      <ApplyModal
        job={activeJobForApply}
        isOpen={Boolean(activeJobForApply)}
        onClose={() => setActiveJobForApply(null)}
        onSuccess={() => {}}
      />

      <Footer />
    </div>
  );
}

export default function JobsPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center">Loading jobs...</div>}>
      <JobsContent />
    </Suspense>
  );
}

