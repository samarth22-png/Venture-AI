import { useState } from "react";

const INDUSTRIES = [
  "Artificial Intelligence & SaaS",
  "E-Commerce & Retail",
  "FinTech & Blockchain",
  "HealthTech & BioTech",
  "EdTech & Learning Tech",
  "PropTech & Real Estate",
  "CleanTech & Sustainability",
  "Logistics & Supply Chain",
  "Entertainment & Creator Economy",
  "Other Services",
];

const STAGES = [
  { value: "Idea", label: "Idea Phase (Pre-product)" },
  { value: "MVP", label: "MVP Phase (Prototype or Beta built)" },
  { value: "Existing Business", label: "Existing Business (Generating traction/revenue)" },
];

const StartupForm = ({ onSubmit, isLoading }) => {
  const initialFormState = {
    startupName: "",
    description: "",
    industry: "",
    country: "",
    targetAudience: "",
    budget: "",
    businessStage: "Idea",
  };

  const [formData, setFormData] = useState(initialFormState);
  const [errors, setErrors] = useState({});

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
    
    // Clear validation error when typing
    if (errors[name]) {
      setErrors((prev) => ({
        ...prev,
        [name]: null,
      }));
    }
  };

  const validate = () => {
    const newErrors = {};
    if (!formData.startupName.trim()) newErrors.startupName = "Startup name is required";
    if (!formData.description.trim()) newErrors.description = "Startup description is required";
    if (!formData.industry) newErrors.industry = "Industry selection is required";
    if (!formData.country.trim()) newErrors.country = "Country is required";
    if (!formData.targetAudience.trim()) newErrors.targetAudience = "Target audience is required";
    
    const budgetNum = Number(formData.budget);
    if (!formData.budget) {
      newErrors.budget = "Estimated budget is required";
    } else if (isNaN(budgetNum) || budgetNum <= 0) {
      newErrors.budget = "Budget must be a positive number";
    }
    
    if (!formData.businessStage) newErrors.businessStage = "Business stage is required";

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (validate()) {
      onSubmit(formData);
    }
  };

  const handleReset = () => {
    setFormData(initialFormState);
    setErrors({});
  };

  // Shared input class builder
  const inputClass = (field) =>
    `w-full px-4 py-3 rounded-xl bg-surface-900 border text-sm text-surface-100 placeholder-surface-500 transition-all focus:outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/10 ${
      errors[field] ? "border-accent-rose/50" : "border-surface-800"
    }`;

  return (
    <form onSubmit={handleSubmit} className="space-y-6 animate-scale-in">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-5">
        
        {/* Startup Name */}
        <div className="space-y-2">
          <label htmlFor="startupName" className="block text-xs font-semibold text-surface-400 uppercase tracking-wider">
            Startup Name *
          </label>
          <input
            type="text"
            id="startupName"
            name="startupName"
            placeholder="e.g. VentureAI"
            value={formData.startupName}
            onChange={handleChange}
            disabled={isLoading}
            className={inputClass("startupName")}
          />
          {errors.startupName && (
            <p className="text-xs text-accent-rose font-medium">{errors.startupName}</p>
          )}
        </div>

        {/* Industry */}
        <div className="space-y-2">
          <label htmlFor="industry" className="block text-xs font-semibold text-surface-400 uppercase tracking-wider">
            Industry *
          </label>
          <select
            id="industry"
            name="industry"
            value={formData.industry}
            onChange={handleChange}
            disabled={isLoading}
            className={inputClass("industry")}
          >
            <option value="" disabled className="text-surface-500">Select Industry</option>
            {INDUSTRIES.map((ind) => (
              <option key={ind} value={ind} className="bg-surface-950">
                {ind}
              </option>
            ))}
          </select>
          {errors.industry && (
            <p className="text-xs text-accent-rose font-medium">{errors.industry}</p>
          )}
        </div>

        {/* Country */}
        <div className="space-y-2">
          <label htmlFor="country" className="block text-xs font-semibold text-surface-400 uppercase tracking-wider">
            Target Country *
          </label>
          <input
            type="text"
            id="country"
            name="country"
            placeholder="e.g. United States, India"
            value={formData.country}
            onChange={handleChange}
            disabled={isLoading}
            className={inputClass("country")}
          />
          {errors.country && (
            <p className="text-xs text-accent-rose font-medium">{errors.country}</p>
          )}
        </div>

        {/* Estimated Budget */}
        <div className="space-y-2">
          <label htmlFor="budget" className="block text-xs font-semibold text-surface-400 uppercase tracking-wider">
            Estimated Budget (USD) *
          </label>
          <input
            type="number"
            id="budget"
            name="budget"
            placeholder="e.g. 50000"
            value={formData.budget}
            onChange={handleChange}
            disabled={isLoading}
            className={inputClass("budget")}
          />
          {errors.budget && (
            <p className="text-xs text-accent-rose font-medium">{errors.budget}</p>
          )}
        </div>

        {/* Target Audience */}
        <div className="space-y-2">
          <label htmlFor="targetAudience" className="block text-xs font-semibold text-surface-400 uppercase tracking-wider">
            Target Audience *
          </label>
          <input
            type="text"
            id="targetAudience"
            name="targetAudience"
            placeholder="e.g. Small business owners, Software developers"
            value={formData.targetAudience}
            onChange={handleChange}
            disabled={isLoading}
            className={inputClass("targetAudience")}
          />
          {errors.targetAudience && (
            <p className="text-xs text-accent-rose font-medium">{errors.targetAudience}</p>
          )}
        </div>

        {/* Business Stage */}
        <div className="space-y-2">
          <label htmlFor="businessStage" className="block text-xs font-semibold text-surface-400 uppercase tracking-wider">
            Business Stage *
          </label>
          <select
            id="businessStage"
            name="businessStage"
            value={formData.businessStage}
            onChange={handleChange}
            disabled={isLoading}
            className={inputClass("businessStage")}
          >
            {STAGES.map((st) => (
              <option key={st.value} value={st.value} className="bg-surface-950">
                {st.label}
              </option>
            ))}
          </select>
          {errors.businessStage && (
            <p className="text-xs text-accent-rose font-medium">{errors.businessStage}</p>
          )}
        </div>

        {/* Description — Full Width */}
        <div className="space-y-2 md:col-span-2">
          <label htmlFor="description" className="block text-xs font-semibold text-surface-400 uppercase tracking-wider">
            Startup Description *
          </label>
          <textarea
            id="description"
            name="description"
            rows="5"
            placeholder="Describe your startup, the problem it solves, and how it works..."
            value={formData.description}
            onChange={handleChange}
            disabled={isLoading}
            className={`${inputClass("description")} resize-none`}
          />
          {errors.description && (
            <p className="text-xs text-accent-rose font-medium">{errors.description}</p>
          )}
        </div>
      </div>

      {/* Buttons */}
      <div className="flex flex-col sm:flex-row items-center justify-end gap-3 pt-6 border-t border-surface-800/80 animate-fade-in">
        <button
          type="button"
          onClick={handleReset}
          disabled={isLoading}
          className="w-full sm:w-auto px-6 py-2.5 rounded-xl border border-surface-700/60 text-sm font-semibold text-surface-300 hover:text-surface-100 hover:bg-surface-800/40 transition-colors focus-ring disabled:opacity-50"
        >
          Reset Form
        </button>
        
        <button
          type="submit"
          disabled={isLoading}
          className="w-full sm:w-auto px-8 py-2.5 rounded-xl font-semibold text-sm gradient-primary text-surface-950 hover:opacity-90 hover:shadow-lg hover:shadow-primary-500/15 transition-all focus-ring disabled:opacity-60 flex items-center justify-center gap-2"
        >
          {isLoading ? (
            <>
              <svg className="animate-spin h-4 w-4 text-surface-950" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
              </svg>
              Analyzing Idea...
            </>
          ) : (
            "Analyze Startup"
          )}
        </button>
      </div>
    </form>
  );
};

export default StartupForm;
