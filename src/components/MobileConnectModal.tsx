'use client';

import React from 'react';
import { Smartphone, X, Wifi, Globe, Copy, Check } from 'lucide-react';
import { useToast } from './Toast';

interface MobileConnectModalProps {
  isOpen: boolean;
  onClose: () => void;
  localIp: string;
  port: number;
}

export default function MobileConnectModal({
  isOpen,
  onClose,
  localIp,
  port,
}: MobileConnectModalProps) {
  const { showToast } = useToast();
  const [copied, setCopied] = React.useState(false);

  if (!isOpen) return null;

  const isPublicHosted =
    typeof window !== 'undefined' &&
    window.location.hostname !== 'localhost' &&
    window.location.hostname !== '127.0.0.1';

  const shareUrl = isPublicHosted
    ? window.location.origin
    : `http://${localIp}:${port}`;

  const qrCodeUrl = `https://api.qrserver.com/v1/create-qr-code/?size=240x240&data=${encodeURIComponent(
    shareUrl
  )}`;

  const handleCopy = () => {
    navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    showToast(
      isPublicHosted
        ? 'Đã sao chép link chia sẻ ứng dụng!'
        : 'Đã sao chép link truy cập điện thoại!',
      'success'
    );
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl shadow-elevated border border-slate-200 w-full max-w-md p-6 sm:p-7 space-y-5 animate-in zoom-in-95">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
              {isPublicHosted ? <Globe className="w-5 h-5" /> : <Smartphone className="w-5 h-5" />}
            </div>
            <div>
              <h3 className="font-bold text-base text-slate-900">
                {isPublicHosted ? 'Chia sẻ & Mở trên điện thoại' : 'Mở trên điện thoại'}
              </h3>
              <p className="text-xs text-slate-500">
                {isPublicHosted
                  ? 'Gửi link hoặc quét mã QR để mọi người cùng học'
                  : 'Quét mã QR để học ngay trên điện thoại'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex flex-col items-center justify-center p-4 bg-slate-50 rounded-2xl border border-slate-200/80">
          <div className="bg-white p-3 rounded-2xl shadow-sm border border-slate-100">
            <img
              src={qrCodeUrl}
              alt="QR Code chia sẻ ứng dụng"
              width={200}
              height={200}
              className="rounded-lg"
            />
          </div>
          <p className="text-xs text-slate-500 mt-3 text-center">
            Dùng <b>Camera iPhone</b> hoặc <b>Zalo / Google Lens trên Android</b> để quét mã
          </p>
        </div>

        <div className="space-y-1.5">
          <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            {isPublicHosted
              ? 'Link chia sẻ trực tuyến cho mọi người:'
              : 'Hoặc gõ địa chỉ này vào trình duyệt điện thoại:'}
          </label>
          <div className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-100 border border-slate-200 text-xs font-mono text-slate-800">
            <span className="flex-1 font-bold text-blue-700 truncate">{shareUrl}</span>
            <button
              onClick={handleCopy}
              className="p-1.5 rounded-lg bg-white shadow-2xs hover:bg-slate-50 text-slate-600 hover:text-blue-600 transition flex-shrink-0"
              title="Sao chép"
            >
              {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {isPublicHosted ? (
          <div className="p-3.5 rounded-xl bg-emerald-50/80 border border-emerald-200 text-xs text-emerald-900 space-y-1.5">
            <div className="flex items-center gap-1.5 font-bold">
              <Globe className="w-4 h-4 text-emerald-600" />
              <span>Truy cập mọi lúc, mọi nơi:</span>
            </div>
            <ul className="list-disc list-inside space-y-1 text-[11px] text-emerald-800">
              <li>Bất kỳ ai có đường link này đều có thể truy cập từ điện thoại hoặc máy tính qua Internet.</li>
              <li>
                <b>Cài như App trên điện thoại:</b> Trên Safari (iOS) chọn <i>Chia sẻ → Thêm vào MH chính</i>. Trên Chrome (Android) chọn menu 3 chấm → <b>Cài đặt ứng dụng</b>.
              </li>
            </ul>
          </div>
        ) : (
          <div className="p-3.5 rounded-xl bg-amber-50/80 border border-amber-200 text-xs text-amber-900 space-y-1.5">
            <div className="flex items-center gap-1.5 font-bold">
              <Wifi className="w-4 h-4 text-amber-600" />
              <span>Điều kiện kết nối nội bộ:</span>
            </div>
            <ul className="list-disc list-inside space-y-1 text-[11px] text-amber-800">
              <li>Điện thoại và máy tính cần kết nối vào <b>cùng một mạng Wi-Fi</b>.</li>
              <li>
                <b>Cài đặt như App:</b> Trên Safari (iOS) chọn <i>Chia sẻ → Thêm vào MH chính</i>. Trên Chrome (Android) chọn menu 3 chấm → <b>Cài đặt ứng dụng</b>.
              </li>
            </ul>
          </div>
        )}

        <div className="pt-2 flex justify-end">
          <button
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs transition"
          >
            Đã hiểu
          </button>
        </div>
      </div>
    </div>
  );
}
