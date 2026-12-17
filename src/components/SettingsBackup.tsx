'use client';

import React, { useState, useEffect } from 'react';
import {
  Settings,
  Download,
  Upload,
  Save,
  FileSpreadsheet,
  FileJson,
  Sparkles,
} from 'lucide-react';
import { useToast } from './Toast';

export default function SettingsBackup() {
  const { showToast } = useToast();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [wordsTarget, setWordsTarget] = useState(10);
  const [reviewTarget, setReviewTarget] = useState(15);
  const [userName, setUserName] = useState('Người học tiếng Anh');
  const [theme, setTheme] = useState('light');
  const [geminiApiKey, setGeminiApiKey] = useState('');

  const [backupFile, setBackupFile] = useState<File | null>(null);
  const [restoring, setRestoring] = useState(false);
  const [seeding, setSeeding] = useState(false);

  useEffect(() => {
    const fetchSettings = async () => {
      setLoading(true);
      try {
        const res = await fetch('/api/settings');
        if (res.ok) {
          const data = await res.json();
          setWordsTarget(data.targetWordsPerDay || 10);
          setReviewTarget(data.targetReviewPerDay || 15);
          setUserName(data.name || 'Người học tiếng Anh');
          setTheme(data.theme || 'light');
          setGeminiApiKey(data.geminiApiKey || '');
        }
      } catch {
        showToast('Lỗi tải cài đặt', 'error');
      } finally {
        setLoading(false);
      }
    };

    fetchSettings();
  }, [showToast]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: userName,
          targetWordsPerDay: wordsTarget,
          targetReviewPerDay: reviewTarget,
          theme,
          geminiApiKey,
        }),
      });
      if (!res.ok) throw new Error('Không thể lưu cài đặt');
      showToast('Đã lưu cấu hình học tập và API Key thành công!', 'success');
    } catch {
      showToast('Lỗi lưu cài đặt', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleRestoreBackup = async () => {
    if (!backupFile) {
      showToast('Vui lòng chọn file JSON sao lưu', 'error');
      return;
    }

    if (!confirm('Khôi phục sẽ thay thế dữ liệu hiện tại bằng dữ liệu từ file sao lưu. Bạn có muốn tiếp tục?')) {
      return;
    }

    setRestoring(true);
    try {
      const text = await backupFile.text();
      const backupData = JSON.parse(text);

      const res = await fetch('/api/backup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'restore', backupData }),
      });

      if (!res.ok) throw new Error('Khôi phục dữ liệu thất bại');
      showToast('Khôi phục dữ liệu thành công! Trang sẽ làm mới.', 'success');
      setTimeout(() => {
        window.location.reload();
      }, 1500);
    } catch (err: any) {
      showToast(err.message || 'Lỗi khôi phục sao lưu', 'error');
    } finally {
      setRestoring(false);
    }
  };

  const handleSeedSample = async () => {
    setSeeding(true);
    try {
      const res = await fetch('/api/backup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'seed_sample' }),
      });
      if (!res.ok) throw new Error('Nạp dữ liệu mẫu thất bại');
      const data = await res.json();
      showToast(data.message || 'Đã nạp dữ liệu mẫu tiếng Anh thành công!', 'success');
      setTimeout(() => {
        window.location.reload();
      }, 1200);
    } catch {
      showToast('Lỗi khi nạp dữ liệu mẫu', 'error');
    } finally {
      setSeeding(false);
    }
  };

  const handleCleanData = async () => {
    if (!confirm('CẢNH BÁO: Hành động này sẽ xóa toàn bộ từ vựng và ngữ pháp do bạn nhập. Bạn có chắc chắn muốn xóa sạch?')) {
      return;
    }

    try {
      const res = await fetch('/api/backup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'clean_all' }),
      });

      if (!res.ok) throw new Error('Xóa thất bại');
      showToast('Đã xóa sạch dữ liệu từ vựng và ngữ pháp.', 'info');
      setTimeout(() => {
        window.location.reload();
      }, 1500);
    } catch {
      showToast('Lỗi khi xóa sạch dữ liệu', 'error');
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-soft">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center">
            <Settings className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">
              Cài đặt & Sao lưu dữ liệu
            </h1>
            <p className="text-sm text-slate-500 mt-0.5">
              Thiết lập mục tiêu học mỗi ngày, cấu hình AI Gemini và xuất/nhập dữ liệu học tập cá nhân.
            </p>
          </div>
        </div>
      </div>

      <form onSubmit={handleSaveSettings} className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-soft space-y-5">
        <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-blue-600" />
          <span>Mục tiêu học tập hàng ngày</span>
        </h2>

        {loading ? (
          <p className="text-xs text-slate-400">Đang tải cấu hình...</p>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Tên hiển thị người học
                </label>
                <input
                  type="text"
                  value={userName}
                  onChange={(e) => setUserName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Giao diện màu sắc
                </label>
                <select
                  value={theme}
                  onChange={(e) => setTheme(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none"
                >
                  <option value="light">Trắng & Xanh Navy hiện đại (Mặc định)</option>
                  <option value="navy">Đậm sắc Navy chuẩn học thuật</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Mục tiêu từ vựng mới mỗi ngày
                </label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={wordsTarget}
                  onChange={(e) => setWordsTarget(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
                <p className="text-[11px] text-slate-400 mt-1">Khuyến nghị: 10 - 20 từ mỗi ngày</p>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Mục tiêu lượt ôn tập thẻ mỗi ngày
                </label>
                <input
                  type="number"
                  min={1}
                  max={200}
                  value={reviewTarget}
                  onChange={(e) => setReviewTarget(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
                <p className="text-[11px] text-slate-400 mt-1">Khuyến nghị: 15 - 30 lượt ôn mỗi ngày</p>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 space-y-2">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-bold text-slate-700 uppercase flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
                  <span>Google Gemini API Key (Tự động tạo & chấm bài tập bằng AI)</span>
                </label>
                {geminiApiKey ? (
                  <span className="text-[11px] font-bold text-emerald-600 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
                    ✓ Đã kích hoạt AI
                  </span>
                ) : (
                  <span className="text-[11px] text-slate-400">Tùy chọn (Miễn phí)</span>
                )}
              </div>

              <input
                type="password"
                placeholder="Dán API Key (AIzaSy...) để AI tự động sáng tạo đề và chấm dịch Việt → Anh"
                value={geminiApiKey}
                onChange={(e) => setGeminiApiKey(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 font-mono"
              />

              <p className="text-[11px] text-slate-500">
                Khi nhập API Key, AI sẽ tự động tạo câu luyện dịch Việt → Anh và câu trắc nghiệm IELTS/TOEIC hoàn toàn mới mỗi lần bạn ôn tập.{' '}
                <a
                  href="https://aistudio.google.com/app/apikey"
                  target="_blank"
                  rel="noreferrer"
                  className="text-blue-600 font-bold hover:underline"
                >
                  Lấy API Key miễn phí tại Google AI Studio ↗
                </a>
              </p>
            </div>

            <div className="pt-3 border-t border-slate-100 flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs shadow-md shadow-blue-500/20 transition flex items-center gap-1.5"
              >
                <Save className="w-4 h-4" />
                <span>{saving ? 'Đang lưu...' : 'Lưu cấu hình & API Key'}</span>
              </button>
            </div>
          </>
        )}
      </form>

      <div className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-soft space-y-4">
        <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
          <Download className="w-4 h-4 text-emerald-600" />
          <span>Sao lưu & Xuất toàn bộ dữ liệu</span>
        </h2>
        <p className="text-xs text-slate-500 leading-relaxed">
          Xuất toàn bộ cơ sở dữ liệu bao gồm từ vựng, ngữ pháp, giáo trình, bài học, lịch sử ôn tập SRS và kết quả thi để lưu trữ an toàn hoặc chuyển sang máy tính khác.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
          <a
            href="/api/backup"
            download
            className="p-4 rounded-xl border border-slate-200 hover:border-blue-400 hover:bg-blue-50/20 transition flex items-center gap-3 group"
          >
            <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center group-hover:scale-105 transition">
              <FileJson className="w-5 h-5" />
            </div>
            <div>
              <span className="font-bold text-sm text-slate-900 block">Tải file sao lưu (JSON)</span>
              <span className="text-xs text-slate-400">Đầy đủ 100% dữ liệu quan hệ</span>
            </div>
          </a>

          <a
            href="/api/vocabulary/export?format=xlsx"
            download
            className="p-4 rounded-xl border border-slate-200 hover:border-emerald-400 hover:bg-emerald-50/20 transition flex items-center gap-3 group"
          >
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center group-hover:scale-105 transition">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <span className="font-bold text-sm text-slate-900 block">Xuất từ vựng sang Excel</span>
              <span className="text-xs text-slate-400">File định dạng chuẩn .xlsx</span>
            </div>
          </a>
        </div>
      </div>

      <div className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-soft space-y-4">
        <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
          <Upload className="w-4 h-4 text-indigo-600" />
          <span>Khôi phục dữ liệu từ file sao lưu</span>
        </h2>

        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 space-y-3">
          <input
            type="file"
            accept=".json"
            onChange={(e) => setBackupFile(e.target.files?.[0] || null)}
            className="text-xs text-slate-700 block w-full file:mr-4 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100"
          />
          <button
            onClick={handleRestoreBackup}
            disabled={!backupFile || restoring}
            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-semibold text-xs rounded-xl shadow transition"
          >
            {restoring ? 'Đang khôi phục...' : 'Khôi phục từ file JSON'}
          </button>
        </div>

        {/* One-click Sample Seed (great for brand-new cloud DB) */}
        <div className="pt-4 border-t border-slate-100 flex items-center justify-between text-xs gap-3">
          <div>
            <span className="font-bold text-blue-700 block">Nạp bộ dữ liệu mẫu tiếng Anh</span>
            <span className="text-slate-400">
              Tự động tạo 8 chủ đề, giáo trình mẫu, 16 từ vựng IPA và 6 cấu trúc ngữ pháp (không ghi đè dữ liệu sẵn có)
            </span>
          </div>
          <button
            type="button"
            disabled={seeding}
            onClick={handleSeedSample}
            className="px-3.5 py-2 rounded-xl bg-blue-50 hover:bg-blue-100 disabled:opacity-50 text-blue-700 border border-blue-200 font-semibold transition flex-shrink-0"
          >
            {seeding ? 'Đang nạp...' : 'Nạp dữ liệu mẫu'}
          </button>
        </div>

        <div className="pt-4 border-t border-slate-100 flex items-center justify-between text-xs">
          <div>
            <span className="font-bold text-rose-600 block">Xóa sạch từ vựng & ngữ pháp</span>
            <span className="text-slate-400">Đặt lại kho dữ liệu để bắt đầu nhập từ đầu</span>
          </div>
          <button
            onClick={handleCleanData}
            className="px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-semibold transition"
          >
            Xóa toàn bộ
          </button>
        </div>
      </div>
    </div>
  );
}
