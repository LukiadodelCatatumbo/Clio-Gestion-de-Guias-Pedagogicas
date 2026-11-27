"use client";

import React, { useState } from "react";
import { UploadCloud, FileSpreadsheet, CheckCircle2 } from "lucide-react";

export function DropZone({ onFileSelect, acceptedFormats = ".xlsx, .xls, .csv" }) {
  const [isDragging, setIsDragging] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);

  const handleDragOver = (e) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      setSelectedFile(file);
      onFileSelect?.(file);
    }
  };

  const handleFileInput = (e) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setSelectedFile(file);
      onFileSelect?.(file);
    }
  };

  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={`border-2 border-dashed rounded-2xl p-8 text-center transition-colors duration-150 flex flex-col items-center justify-center gap-3 cursor-pointer ${
        isDragging
          ? "border-[#39A900] bg-[#39A900]/5 dark:bg-[#39A900]/10"
          : "border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40 hover:border-[#39A900]"
      }`}
    >
      <input
        type="file"
        accept={acceptedFormats}
        onChange={handleFileInput}
        id="bulk-file-input"
        className="sr-only"
      />
      <label htmlFor="bulk-file-input" className="cursor-pointer flex flex-col items-center gap-2">
        {selectedFile ? (
          <>
            <div className="size-12 rounded-xl bg-emerald-500/10 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <CheckCircle2 className="size-6" />
            </div>
            <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
              {selectedFile.name}
            </p>
            <p className="text-[0.6875rem] text-slate-400">
              {(selectedFile.size / 1024).toFixed(1)} KB — Listo para procesar
            </p>
          </>
        ) : (
          <>
            <div className="size-12 rounded-xl bg-[#39A900]/10 dark:bg-[#39A900]/20 text-[#2D8600] dark:text-emerald-400 flex items-center justify-center">
              <UploadCloud className="size-6" />
            </div>
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Arrastra tu archivo Excel o CSV aquí, o <span className="text-[#39A900] font-bold underline">selecciónalo</span>
            </p>
            <p className="text-[0.625rem] text-slate-400 uppercase tracking-wider">
              Formatos admitidos: .xlsx, .xls, .csv (Máximo 10 MB)
            </p>
          </>
        )}
      </label>
    </div>
  );
}

export default DropZone;
