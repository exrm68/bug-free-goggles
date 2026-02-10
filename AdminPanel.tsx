import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  X, Upload, Layout, Settings, LogOut, Trash2, Edit, Plus, Save, 
  Film, TrendingUp, Image, Bell, Palette, ChevronRight, List
} from 'lucide-react';
import { signInWithEmailAndPassword, onAuthStateChanged, signOut, User } from 'firebase/auth';
import { 
  collection, addDoc, getDocs, deleteDoc, doc, updateDoc, serverTimestamp, 
  query, orderBy, setDoc, getDoc
} from 'firebase/firestore';
import { auth, db } from '../firebase';
import { Movie, Episode, AppSettings, StoryItem, BannerItem } from '../types';

interface AdminPanelProps {
  onClose: () => void;
}

const AdminPanel: React.FC<AdminPanelProps> = ({ onClose }) => {
  const [activeTab, setActiveTab] = useState('upload');
  const [user, setUser] = useState<User | null>(null);
  
  // Login State
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');

  // ========== SIMPLIFIED CONTENT STATE ==========
  const [contentType, setContentType] = useState<'movie' | 'series'>('movie'); // Toggle
  const [isEditing, setIsEditing] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);

  // Basic Fields (সব content এর জন্য common)
  const [title, setTitle] = useState('');
  const [thumbnail, setThumbnail] = useState('');
  const [category, setCategory] = useState('Exclusive');
  const [year, setYear] = useState('2024');
  const [rating, setRating] = useState('9.0');
  const [description, setDescription] = useState('');

  // Movie Code (Single movie এর জন্য)
  const [movieCode, setMovieCode] = useState('');

  // Episodes (Series এর জন্য)
  const [episodes, setEpisodes] = useState<Episode[]>([]);
  const [epTitle, setEpTitle] = useState('');
  const [epSeason, setEpSeason] = useState('1');
  const [epNumber, setEpNumber] = useState('1');
  const [epCode, setEpCode] = useState('');

  // Lists
  const [movieList, setMovieList] = useState<Movie[]>([]);
  const [stories, setStories] = useState<StoryItem[]>([]);
  const [banners, setBanners] = useState<BannerItem[]>([]);

  // Settings
  const [botUsername, setBotUsername] = useState('');
  const [channelLink, setChannelLink] = useState('');
  const [noticeText, setNoticeText] = useState('');
  const [noticeEnabled, setNoticeEnabled] = useState(true);
  const [categories, setCategories] = useState<string[]>(['Exclusive', 'Korean Drama', 'Series']);

  // Banner Form
  const [bannerTitle, setBannerTitle] = useState('');
  const [bannerImage, setBannerImage] = useState('');

  // Story Form
  const [storyImage, setStoryImage] = useState('');

  // ========== AUTH ==========
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
    });
    return () => unsubscribe();
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await signInWithEmailAndPassword(auth, email, password);
      showSuccess('✅ লগইন সফল হয়েছে!');
    } catch (err: any) {
      alert('❌ ইমেইল বা পাসওয়ার্ড ভুল');
    }
    setLoading(false);
  };

  const handleLogout = async () => {
    await signOut(auth);
    onClose();
  };

  const showSuccess = (msg: string) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(''), 3000);
  };

  // ========== FETCH DATA ==========
  const fetchMovies = async () => {
    try {
      const q = query(collection(db, "movies"), orderBy("createdAt", "desc"));
      const snapshot = await getDocs(q);
      const list = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as Movie[];
      setMovieList(list);
    } catch (e) {
      console.error("Error:", e);
    }
  };

  const fetchBanners = async () => {
    try {
      const q = query(collection(db, "banners"), orderBy("order", "asc"));
      const snapshot = await getDocs(q);
      const list = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as BannerItem[];
      setBanners(list);
    } catch (e) {
      console.error("Error:", e);
    }
  };

  const fetchStories = async () => {
    try {
      const q = query(collection(db, "stories"), orderBy("order", "asc"));
      const snapshot = await getDocs(q);
      const list = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as StoryItem[];
      setStories(list);
    } catch (e) {
      console.error("Error:", e);
    }
  };

  const fetchSettings = async () => {
    try {
      const docRef = doc(db, 'settings', 'config');
      const docSnap = await getDoc(docRef);
      if (docSnap.exists()) {
        const data = docSnap.data();
        setBotUsername(data.botUsername || '');
        setChannelLink(data.channelLink || '');
        setNoticeText(data.noticeText || '');
        setNoticeEnabled(data.noticeEnabled !== false);
        setCategories(data.categories || ['Exclusive', 'Korean Drama', 'Series']);
      }
    } catch (e) {
      console.error("Error:", e);
    }
  };

  useEffect(() => {
    if (user) {
      if (activeTab === 'content') fetchMovies();
      if (activeTab === 'banners') fetchBanners();
      if (activeTab === 'stories') fetchStories();
      if (activeTab === 'settings') fetchSettings();
    }
  }, [user, activeTab]);

  // ========== CONTENT MANAGEMENT ==========
  
  const addEpisode = () => {
    if (!epTitle || !epCode) {
      alert('⚠️ Episode Title এবং Code দিন!');
      return;
    }

    const newEp: Episode = {
      id: `ep_${Date.now()}`,
      season: parseInt(epSeason) || 1,
      number: parseInt(epNumber) || 1,
      title: epTitle,
      duration: '45m',
      telegramCode: epCode
    };

    setEpisodes([...episodes, newEp]);
    setEpTitle('');
    setEpNumber(String(parseInt(epNumber) + 1));
    setEpCode('');
    showSuccess(`✅ Episode ${newEp.number} যোগ হয়েছে!`);
  };

  const removeEpisode = (id: string) => {
    setEpisodes(episodes.filter(ep => ep.id !== id));
  };

  const handlePublish = async () => {
    if (!title || !thumbnail || !category) {
      alert('⚠️ Title, Thumbnail এবং Category দিন!');
      return;
    }

    // Validation
    if (contentType === 'movie' && !movieCode) {
      alert('⚠️ Movie Code দিন!');
      return;
    }

    if (contentType === 'series' && episodes.length === 0) {
      alert('⚠️ অন্তত একটা Episode যোগ করুন!');
      return;
    }

    setLoading(true);
    try {
      const movieData: any = {
        title,
        thumbnail,
        category,
        rating: parseFloat(rating) || 9.0,
        views: '1.2M',
        year,
        description,
        createdAt: serverTimestamp()
      };

      // Movie vs Series
      if (contentType === 'movie') {
        movieData.telegramCode = movieCode;
      } else {
        // Series
        const sortedEps = [...episodes].sort((a, b) => {
          if (a.season !== b.season) return a.season - b.season;
          return a.number - b.number;
        });
        movieData.episodes = sortedEps;
      }

      if (isEditing && editId) {
        await updateDoc(doc(db, 'movies', editId), movieData);
        showSuccess('✅ আপডেট সফল!');
      } else {
        await addDoc(collection(db, 'movies'), movieData);
        showSuccess('✅ আপলোড সফল!');
      }

      resetForm();
      fetchMovies();
    } catch (err: any) {
      alert('❌ Error: ' + err.message);
    }
    setLoading(false);
  };

  const handleEdit = (movie: Movie) => {
    setTitle(movie.title);
    setThumbnail(movie.thumbnail);
    setCategory(movie.category);
    setYear(movie.year || '2024');
    setRating(movie.rating?.toString() || '9.0');
    setDescription(movie.description || '');

    if (movie.episodes && movie.episodes.length > 0) {
      setContentType('series');
      setEpisodes(movie.episodes);
      setMovieCode('');
    } else {
      setContentType('movie');
      setMovieCode(movie.telegramCode || '');
      setEpisodes([]);
    }

    setIsEditing(true);
    setEditId(movie.id);
    setActiveTab('upload');
  };

  const handleDelete = async (id: string) => {
    if (!confirm('মুছে ফেলবেন?')) return;
    
    setLoading(true);
    try {
      await deleteDoc(doc(db, 'movies', id));
      showSuccess('✅ মুছে ফেলা হয়েছে!');
      fetchMovies();
    } catch (err: any) {
      alert('❌ Error: ' + err.message);
    }
    setLoading(false);
  };

  const resetForm = () => {
    setTitle('');
    setThumbnail('');
    setCategory('Exclusive');
    setYear('2024');
    setRating('9.0');
    setDescription('');
    setMovieCode('');
    setEpisodes([]);
    setContentType('movie');
    setIsEditing(false);
    setEditId(null);
  };

  // ========== BANNER MANAGEMENT ==========
  const handleAddBanner = async () => {
    if (!bannerTitle || !bannerImage) {
      alert('⚠️ Title এবং Image দিন!');
      return;
    }

    setLoading(true);
    try {
      await addDoc(collection(db, 'banners'), {
        title: bannerTitle,
        image: bannerImage,
        order: banners.length + 1,
        isActive: true,
        createdAt: serverTimestamp()
      });
      showSuccess('✅ Banner যোগ হয়েছে!');
      setBannerTitle('');
      setBannerImage('');
      fetchBanners();
    } catch (err: any) {
      alert('❌ Error: ' + err.message);
    }
    setLoading(false);
  };

  const handleDeleteBanner = async (id: string) => {
    if (!confirm('মুছবেন?')) return;
    try {
      await deleteDoc(doc(db, 'banners', id));
      showSuccess('✅ মুছে ফেলা হয়েছে!');
      fetchBanners();
    } catch (err: any) {
      alert('❌ Error: ' + err.message);
    }
  };

  // ========== STORY MANAGEMENT ==========
  const handleAddStory = async () => {
    if (!storyImage) {
      alert('⚠️ Image দিন!');
      return;
    }

    setLoading(true);
    try {
      await addDoc(collection(db, 'stories'), {
        image: storyImage,
        order: stories.length + 1,
        createdAt: serverTimestamp()
      });
      showSuccess('✅ Story যোগ হয়েছে!');
      setStoryImage('');
      fetchStories();
    } catch (err: any) {
      alert('❌ Error: ' + err.message);
    }
    setLoading(false);
  };

  const handleDeleteStory = async (id: string) => {
    if (!confirm('মুছবেন?')) return;
    try {
      await deleteDoc(doc(db, 'stories', id));
      showSuccess('✅ মুছে ফেলা হয়েছে!');
      fetchStories();
    } catch (err: any) {
      alert('❌ Error: ' + err.message);
    }
  };

  // ========== SETTINGS ==========
  const handleSaveSettings = async () => {
    setLoading(true);
    try {
      await setDoc(doc(db, 'settings', 'config'), {
        botUsername,
        channelLink,
        noticeText,
        noticeEnabled,
        categories
      });
      showSuccess('✅ Settings সেভ হয়েছে!');
    } catch (err: any) {
      alert('❌ Error: ' + err.message);
    }
    setLoading(false);
  };

  // ========== LOGIN UI ==========
  if (!user) {
    return (
      <div className="fixed inset-0 bg-black/95 z-50 flex items-center justify-center p-4">
        <div className="bg-gray-900 rounded-2xl p-8 max-w-md w-full border border-gray-800">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-2xl font-bold text-white">Admin Login</h2>
            <button onClick={onClose} className="text-gray-400 hover:text-white">
              <X size={24} />
            </button>
          </div>
          <form onSubmit={handleLogin} className="space-y-4">
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email"
              className="w-full px-4 py-3 bg-gray-800 border border-gray-700 rounded-lg text-white"
            />
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password"
              className="w-full px-4 py-3 bg-gray-800 border border-gray-700 rounded-lg text-white"
            />
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-red-600 text-white py-3 rounded-lg font-bold hover:bg-red-700"
            >
              {loading ? 'Loading...' : 'Login'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  // ========== MAIN ADMIN UI ==========
  return (
    <div className="fixed inset-0 bg-black z-50 overflow-hidden flex flex-col">
      {/* Header */}
      <div className="bg-gray-900 border-b border-gray-800 p-4">
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-bold text-white">🎬 Admin Panel</h1>
          <div className="flex items-center gap-3">
            <button onClick={handleLogout} className="text-gray-400 hover:text-white flex items-center gap-2">
              <LogOut size={18} />
              Logout
            </button>
            <button onClick={onClose} className="text-gray-400 hover:text-white">
              <X size={24} />
            </button>
          </div>
        </div>
      </div>

      {/* Success Message */}
      <AnimatePresence>
        {successMsg && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="absolute top-20 left-1/2 -translate-x-1/2 bg-green-600 text-white px-6 py-3 rounded-lg shadow-lg z-50"
          >
            {successMsg}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Tabs */}
      <div className="bg-gray-900 border-b border-gray-800 px-4 flex gap-2 overflow-x-auto">
        {[
          { id: 'upload', icon: Upload, label: 'Upload' },
          { id: 'content', icon: List, label: 'Content' },
          { id: 'banners', icon: Layout, label: 'Banners' },
          { id: 'stories', icon: Image, label: 'Stories' },
          { id: 'settings', icon: Settings, label: 'Settings' }
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-2 px-4 py-3 border-b-2 transition-colors ${
              activeTab === tab.id
                ? 'border-red-600 text-red-600'
                : 'border-transparent text-gray-400 hover:text-white'
            }`}
          >
            <tab.icon size={18} />
            <span className="font-medium whitespace-nowrap">{tab.label}</span>
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-6">
        <div className="max-w-4xl mx-auto">
          
          {/* ========== UPLOAD TAB ========== */}
          {activeTab === 'upload' && (
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <h2 className="text-2xl font-bold text-white">
                  {isEditing ? '✏️ Edit Content' : '➕ Upload New'}
                </h2>
                {isEditing && (
                  <button onClick={resetForm} className="text-gray-400 hover:text-white text-sm">
                    Cancel Edit
                  </button>
                )}
              </div>

              {/* Content Type Toggle */}
              <div className="bg-gray-800 rounded-xl p-4 border border-gray-700">
                <label className="block text-sm text-gray-400 mb-3">Content Type</label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    onClick={() => {
                      setContentType('movie');
                      setEpisodes([]);
                    }}
                    className={`p-4 rounded-lg border-2 transition-all ${
                      contentType === 'movie'
                        ? 'border-red-600 bg-red-600/10 text-red-600'
                        : 'border-gray-700 bg-gray-900 text-gray-400 hover:border-gray-600'
                    }`}
                  >
                    <Film className="mx-auto mb-2" size={24} />
                    <div className="font-bold">Single Movie</div>
                    <div className="text-xs mt-1">একটা ভিডিও</div>
                  </button>
                  <button
                    onClick={() => {
                      setContentType('series');
                      setMovieCode('');
                    }}
                    className={`p-4 rounded-lg border-2 transition-all ${
                      contentType === 'series'
                        ? 'border-blue-600 bg-blue-600/10 text-blue-600'
                        : 'border-gray-700 bg-gray-900 text-gray-400 hover:border-gray-600'
                    }`}
                  >
                    <List className="mx-auto mb-2" size={24} />
                    <div className="font-bold">Series</div>
                    <div className="text-xs mt-1">Multiple Episodes</div>
                  </button>
                </div>
              </div>

              {/* Basic Info */}
              <div className="bg-gray-800 rounded-xl p-6 border border-gray-700 space-y-4">
                <h3 className="font-bold text-white mb-4">📝 Basic Info</h3>
                
                <div>
                  <label className="block text-sm text-gray-400 mb-2">Title *</label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Movie/Series Title"
                    className="w-full px-4 py-3 bg-gray-900 border border-gray-700 rounded-lg text-white"
                  />
                </div>

                <div>
                  <label className="block text-sm text-gray-400 mb-2">Thumbnail URL *</label>
                  <input
                    type="text"
                    value={thumbnail}
                    onChange={(e) => setThumbnail(e.target.value)}
                    placeholder="https://image-link.jpg"
                    className="w-full px-4 py-3 bg-gray-900 border border-gray-700 rounded-lg text-white"
                  />
                  {thumbnail && (
                    <img src={thumbnail} alt="Preview" className="mt-3 h-32 rounded-lg object-cover" />
                  )}
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm text-gray-400 mb-2">Category *</label>
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      className="w-full px-4 py-3 bg-gray-900 border border-gray-700 rounded-lg text-white"
                    >
                      {categories.map(cat => (
                        <option key={cat} value={cat}>{cat}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm text-gray-400 mb-2">Year</label>
                    <input
                      type="text"
                      value={year}
                      onChange={(e) => setYear(e.target.value)}
                      placeholder="2024"
                      className="w-full px-4 py-3 bg-gray-900 border border-gray-700 rounded-lg text-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm text-gray-400 mb-2">Rating (0-10)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={rating}
                    onChange={(e) => setRating(e.target.value)}
                    className="w-full px-4 py-3 bg-gray-900 border border-gray-700 rounded-lg text-white"
                  />
                </div>

                <div>
                  <label className="block text-sm text-gray-400 mb-2">Description</label>
                  <textarea
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    rows={3}
                    placeholder="Short description..."
                    className="w-full px-4 py-3 bg-gray-900 border border-gray-700 rounded-lg text-white"
                  />
                </div>
              </div>

              {/* Movie Code (শুধু Single Movie এর জন্য) */}
              {contentType === 'movie' && (
                <div className="bg-red-900/20 rounded-xl p-6 border border-red-700/30">
                  <h3 className="font-bold text-red-400 mb-4">🎬 Movie Code</h3>
                  <div>
                    <label className="block text-sm text-gray-400 mb-2">
                      Telegram Bot Code * 
                      <span className="text-xs ml-2">(যেমন: 16, 55, 5572/1773)</span>
                    </label>
                    <input
                      type="text"
                      value={movieCode}
                      onChange={(e) => setMovieCode(e.target.value)}
                      placeholder="16"
                      className="w-full px-4 py-3 bg-gray-900 border border-gray-700 rounded-lg text-white"
                    />
                  </div>
                </div>
              )}

              {/* Episodes (শুধু Series এর জন্য) */}
              {contentType === 'series' && (
                <div className="bg-blue-900/20 rounded-xl p-6 border border-blue-700/30">
                  <h3 className="font-bold text-blue-400 mb-4">📺 Episodes</h3>
                  
                  {/* Add Episode Form */}
                  <div className="bg-gray-900/50 rounded-lg p-4 mb-4 space-y-3">
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs text-gray-400 mb-1">Season</label>
                        <input
                          type="number"
                          value={epSeason}
                          onChange={(e) => setEpSeason(e.target.value)}
                          className="w-full px-3 py-2 bg-gray-900 border border-gray-700 rounded text-white text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-gray-400 mb-1">Episode #</label>
                        <input
                          type="number"
                          value={epNumber}
                          onChange={(e) => setEpNumber(e.target.value)}
                          className="w-full px-3 py-2 bg-gray-900 border border-gray-700 rounded text-white text-sm"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs text-gray-400 mb-1">Episode Title *</label>
                      <input
                        type="text"
                        value={epTitle}
                        onChange={(e) => setEpTitle(e.target.value)}
                        placeholder="Episode name"
                        className="w-full px-3 py-2 bg-gray-900 border border-gray-700 rounded text-white text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-gray-400 mb-1">Telegram Code * (যেমন: 16)</label>
                      <input
                        type="text"
                        value={epCode}
                        onChange={(e) => setEpCode(e.target.value)}
                        placeholder="16"
                        className="w-full px-3 py-2 bg-gray-900 border border-gray-700 rounded text-white text-sm"
                      />
                    </div>
                    <button
                      onClick={addEpisode}
                      className="w-full bg-blue-600 hover:bg-blue-700 text-white py-2 rounded-lg font-medium flex items-center justify-center gap-2"
                    >
                      <Plus size={18} />
                      Add Episode
                    </button>
                  </div>

                  {/* Episodes List */}
                  {episodes.length > 0 && (
                    <div className="space-y-2">
                      <div className="text-sm text-gray-400 mb-2">Added Episodes ({episodes.length})</div>
                      {episodes.map(ep => (
                        <div key={ep.id} className="bg-gray-900 rounded-lg p-3 flex items-center justify-between">
                          <div className="flex-1">
                            <div className="text-white font-medium text-sm">S{ep.season}E{ep.number}: {ep.title}</div>
                            <div className="text-xs text-gray-500">Code: {ep.telegramCode}</div>
                          </div>
                          <button
                            onClick={() => removeEpisode(ep.id)}
                            className="text-red-500 hover:text-red-400 p-2"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Publish Button */}
              <button
                onClick={handlePublish}
                disabled={loading}
                className="w-full bg-gradient-to-r from-red-600 to-red-700 text-white py-4 rounded-xl font-bold text-lg hover:from-red-700 hover:to-red-800 disabled:opacity-50 flex items-center justify-center gap-2"
              >
                <Save size={24} />
                {loading ? 'Processing...' : isEditing ? 'Update' : 'Publish'}
              </button>
            </div>
          )}

          {/* ========== CONTENT TAB ========== */}
          {activeTab === 'content' && (
            <div className="space-y-4">
              <h2 className="text-2xl font-bold text-white">📚 All Content ({movieList.length})</h2>
              
              <div className="space-y-3">
                {movieList.map(movie => (
                  <div key={movie.id} className="bg-gray-800 rounded-lg p-4 border border-gray-700 hover:border-red-500/50 transition-colors">
                    <div className="flex gap-4">
                      <img 
                        src={movie.thumbnail} 
                        alt={movie.title}
                        className="w-20 h-28 object-cover rounded"
                      />
                      <div className="flex-1 min-w-0">
                        <h3 className="text-white font-bold truncate mb-1">{movie.title}</h3>
                        <div className="flex flex-wrap gap-2 text-xs mb-2">
                          <span className="px-2 py-0.5 bg-gray-700 rounded text-gray-300">{movie.category}</span>
                          <span className="px-2 py-0.5 bg-gray-700 rounded text-gray-300">{movie.year}</span>
                          <span className="px-2 py-0.5 bg-yellow-600 rounded text-white">⭐ {movie.rating}</span>
                          {movie.episodes && movie.episodes.length > 0 && (
                            <span className="px-2 py-0.5 bg-blue-600 rounded text-white">
                              📺 {movie.episodes.length} Episodes
                            </span>
                          )}
                        </div>
                        <div className="flex gap-2">
                          <button
                            onClick={() => handleEdit(movie)}
                            className="flex-1 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 rounded text-white text-sm flex items-center justify-center gap-1"
                          >
                            <Edit size={14} />
                            Edit
                          </button>
                          <button
                            onClick={() => handleDelete(movie.id)}
                            className="flex-1 px-3 py-1.5 bg-red-600 hover:bg-red-700 rounded text-white text-sm flex items-center justify-center gap-1"
                          >
                            <Trash2 size={14} />
                            Delete
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              
              {movieList.length === 0 && (
                <div className="text-center py-12 text-gray-400">
                  কোনো content নেই
                </div>
              )}
            </div>
          )}

          {/* ========== BANNERS TAB ========== */}
          {activeTab === 'banners' && (
            <div className="space-y-6">
              <h2 className="text-2xl font-bold text-white">🖼️ Home Banners</h2>
              
              {/* Add Banner */}
              <div className="bg-gray-800 rounded-xl p-6 border border-gray-700 space-y-4">
                <h3 className="font-bold text-white">Add New Banner</h3>
                <input
                  type="text"
                  value={bannerTitle}
                  onChange={(e) => setBannerTitle(e.target.value)}
                  placeholder="Banner Title"
                  className="w-full px-4 py-3 bg-gray-900 border border-gray-700 rounded-lg text-white"
                />
                <input
                  type="text"
                  value={bannerImage}
                  onChange={(e) => setBannerImage(e.target.value)}
                  placeholder="Banner Image URL"
                  className="w-full px-4 py-3 bg-gray-900 border border-gray-700 rounded-lg text-white"
                />
                {bannerImage && (
                  <img src={bannerImage} alt="Preview" className="h-32 rounded-lg object-cover" />
                )}
                <button
                  onClick={handleAddBanner}
                  disabled={loading}
                  className="w-full bg-blue-600 hover:bg-blue-700 text-white py-3 rounded-lg font-bold flex items-center justify-center gap-2"
                >
                  <Plus size={18} />
                  Add Banner
                </button>
              </div>

              {/* Banner List */}
              <div className="space-y-3">
                <h3 className="font-bold text-white">Current Banners ({banners.length})</h3>
                {banners.map((banner, idx) => (
                  <div key={banner.id} className="bg-gray-800 rounded-lg border border-gray-700 overflow-hidden">
                    <img src={banner.image} alt={banner.title} className="w-full h-40 object-cover" />
                    <div className="p-4 flex items-center justify-between">
                      <div>
                        <h4 className="text-white font-bold">{banner.title}</h4>
                        <p className="text-gray-400 text-sm">Order: #{banner.order}</p>
                      </div>
                      <button
                        onClick={() => handleDeleteBanner(banner.id)}
                        className="p-2 bg-red-600 hover:bg-red-700 rounded text-white"
                      >
                        <Trash2 size={18} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ========== STORIES TAB ========== */}
          {activeTab === 'stories' && (
            <div className="space-y-6">
              <h2 className="text-2xl font-bold text-white">📸 Instagram Stories</h2>
              
              {/* Add Story */}
              <div className="bg-gray-800 rounded-xl p-6 border border-gray-700 space-y-4">
                <h3 className="font-bold text-white">Add New Story</h3>
                <input
                  type="text"
                  value={storyImage}
                  onChange={(e) => setStoryImage(e.target.value)}
                  placeholder="Story Image URL (Poster)"
                  className="w-full px-4 py-3 bg-gray-900 border border-gray-700 rounded-lg text-white"
                />
                {storyImage && (
                  <img src={storyImage} alt="Preview" className="w-20 h-20 rounded-full object-cover border-2 border-pink-500" />
                )}
                <button
                  onClick={handleAddStory}
                  disabled={loading}
                  className="w-full bg-pink-600 hover:bg-pink-700 text-white py-3 rounded-lg font-bold flex items-center justify-center gap-2"
                >
                  <Plus size={18} />
                  Add Story
                </button>
              </div>

              {/* Stories List */}
              <div className="space-y-3">
                <h3 className="font-bold text-white">Current Stories ({stories.length})</h3>
                <div className="flex gap-4 overflow-x-auto pb-4">
                  {stories.map(story => (
                    <div key={story.id} className="flex-shrink-0 text-center relative">
                      <img 
                        src={story.image} 
                        alt="Story" 
                        className="w-20 h-20 rounded-full object-cover border-4 border-pink-500"
                      />
                      <button
                        onClick={() => handleDeleteStory(story.id)}
                        className="absolute -top-2 -right-2 bg-red-600 rounded-full p-1"
                      >
                        <X size={14} className="text-white" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ========== SETTINGS TAB ========== */}
          {activeTab === 'settings' && (
            <div className="space-y-6">
              <h2 className="text-2xl font-bold text-white">⚙️ Settings</h2>
              
              <div className="bg-gray-800 rounded-xl p-6 border border-gray-700 space-y-4">
                <div>
                  <label className="block text-sm text-gray-400 mb-2">Telegram Bot Username</label>
                  <input
                    type="text"
                    value={botUsername}
                    onChange={(e) => setBotUsername(e.target.value)}
                    placeholder="YourBot"
                    className="w-full px-4 py-3 bg-gray-900 border border-gray-700 rounded-lg text-white"
                  />
                </div>

                <div>
                  <label className="block text-sm text-gray-400 mb-2">Channel Link</label>
                  <input
                    type="text"
                    value={channelLink}
                    onChange={(e) => setChannelLink(e.target.value)}
                    placeholder="https://t.me/your_channel"
                    className="w-full px-4 py-3 bg-gray-900 border border-gray-700 rounded-lg text-white"
                  />
                </div>

                <div>
                  <label className="block text-sm text-gray-400 mb-2">Notice Text</label>
                  <input
                    type="text"
                    value={noticeText}
                    onChange={(e) => setNoticeText(e.target.value)}
                    placeholder="Important announcement..."
                    className="w-full px-4 py-3 bg-gray-900 border border-gray-700 rounded-lg text-white"
                  />
                </div>

                <div className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    checked={noticeEnabled}
                    onChange={(e) => setNoticeEnabled(e.target.checked)}
                    className="w-5 h-5"
                  />
                  <label className="text-white">Show Notice Bar</label>
                </div>

                <button
                  onClick={handleSaveSettings}
                  disabled={loading}
                  className="w-full bg-green-600 hover:bg-green-700 text-white py-3 rounded-lg font-bold flex items-center justify-center gap-2"
                >
                  <Save size={18} />
                  Save Settings
                </button>
              </div>
            </div>
          )}

        </div>
      </div>
    </div>
  );
};

export default AdminPanel;
