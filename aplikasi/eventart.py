#!/usr/bin/env python3
"""Aplikasi kecil untuk situs EventArt di laptop ini: status, nyalakan, matikan, cadangkan."""
import sys
from pathlib import Path

from PyQt6.QtCore import QProcess, Qt, QTimer, QUrl
from PyQt6.QtGui import QDesktopServices, QFontDatabase, QIcon
from PyQt6.QtNetwork import QNetworkAccessManager, QNetworkReply, QNetworkRequest
from PyQt6.QtWidgets import (QApplication, QCheckBox, QDialog, QFrame, QGridLayout, QHBoxLayout, QLabel,
                             QMessageBox, QPlainTextEdit, QPushButton, QVBoxLayout, QWidget)

FOLDER = Path(__file__).resolve().parent.parent
SERVER, ONLINE = LAYANAN = ('eventart.service', 'eventart-online.service')
LOKAL, SITUS = 'http://127.0.0.1:3000/', 'https://eventart.my.id/'
HIJAU, KUNING, MERAH, ABU = '#2e9e5b', '#c98a1b', '#d0453e', '#8a8f98'


class Baris:
    """Satu baris status: titik warna, nama, keterangan."""

    def __init__(self, kisi, nomor, nama):
        self.titik, self.teks = QLabel('●'), QLabel('Mengecek…')
        kisi.addWidget(self.titik, nomor, 0)
        kisi.addWidget(QLabel(nama), nomor, 1)
        kisi.addWidget(self.teks, nomor, 2)
        self.atur(ABU, 'Mengecek…')

    def atur(self, warna, teks):
        self.titik.setStyleSheet(f'color: {warna}')
        self.teks.setText(teks)


class Jendela(QWidget):
    def __init__(self):
        super().__init__()
        self.setWindowTitle('EventArt')
        self.jaringan = QNetworkAccessManager(self)
        self.aktif = {nama: 'unknown' for nama in LAYANAN}
        self.hidup = {LOKAL: None, SITUS: None}   # None = belum ada jawaban
        self.sibuk = False

        kisi = QGridLayout()
        kisi.setHorizontalSpacing(12)
        kisi.setVerticalSpacing(8)
        kisi.setColumnStretch(2, 1)
        self.baris_server = Baris(kisi, 0, 'Server di laptop')
        self.baris_online = Baris(kisi, 1, 'eventart.my.id')

        self.utama = QPushButton()
        self.utama.clicked.connect(self.nyala_mati)
        self.ulang = self.tombol('Mulai ulang', lambda: self.layanan('restart'))
        self.buka = self.tombol('Buka situs', lambda: QDesktopServices.openUrl(QUrl(SITUS)))
        self.cadangan = self.tombol('Buat cadangan', self.cadangkan)
        self.catatan = self.tombol('Lihat catatan', self.lihat_catatan)
        self.otomatis = QCheckBox('Nyalakan sendiri saat laptop dihidupkan')
        self.otomatis.clicked.connect(lambda nyala: self.layanan('enable' if nyala else 'disable'))

        garis = QFrame()
        garis.setFrameShape(QFrame.Shape.HLine)
        garis.setFrameShadow(QFrame.Shadow.Sunken)
        isi = QVBoxLayout(self)
        isi.setContentsMargins(20, 20, 20, 20)
        isi.setSpacing(16)
        isi.addLayout(kisi)
        isi.addLayout(self.deret(self.utama, self.ulang, self.buka))
        isi.addWidget(garis)
        isi.addWidget(self.otomatis)
        isi.addLayout(self.deret(self.cadangan, self.catatan))
        self.setMinimumWidth(440)

        self.cek()
        self.cek_situs()
        self.berkala(3000, self.cek)
        self.berkala(60000, self.cek_situs)   # jarang, supaya tidak memenuhi statistik Cloudflare

    # ---------- Alat kecil ----------

    @staticmethod
    def tombol(teks, aksi):
        tombol = QPushButton(teks)
        tombol.clicked.connect(lambda: aksi())
        return tombol

    @staticmethod
    def deret(*isi):
        deret = QHBoxLayout()
        for widget in isi:
            deret.addWidget(widget, 1)
        return deret

    def berkala(self, jeda, aksi):
        timer = QTimer(self)
        timer.timeout.connect(lambda: self.isMinimized() or aksi())
        timer.start(jeda)

    def jalankan(self, program, argumen, selesai):
        """Jalankan program tanpa membekukan jendela, lalu panggil selesai(kode, keluaran)."""
        proses = QProcess(self)
        proses.setWorkingDirectory(str(FOLDER))
        proses.setProcessChannelMode(QProcess.ProcessChannelMode.MergedChannels)

        def tuntas(kode, _=None):
            keluaran = bytes(proses.readAll()).decode(errors='replace').strip()
            proses.deleteLater()
            selesai(kode, keluaran)
        proses.finished.connect(tuntas)
        proses.errorOccurred.connect(lambda salah: salah == QProcess.ProcessError.FailedToStart and tuntas(-1))
        proses.start(program, argumen)

    # ---------- Status ----------

    def cek(self):
        def status(_, keluaran):
            self.aktif = dict(zip(LAYANAN, keluaran.split()))
            self.tampilkan()

        def otomatis(_, keluaran):
            if not self.sibuk:
                self.otomatis.setChecked(keluaran.split() == ['enabled', 'enabled'])
        self.jalankan('systemctl', ['--user', 'is-active', *LAYANAN], status)
        self.jalankan('systemctl', ['--user', 'is-enabled', *LAYANAN], otomatis)
        self.tanya(LOKAL)

    def cek_situs(self):
        self.tanya(SITUS)

    def tanya(self, alamat):
        permintaan = QNetworkRequest(QUrl(alamat))
        permintaan.setTransferTimeout(8000)
        permintaan.setHeader(QNetworkRequest.KnownHeaders.UserAgentHeader, 'Aplikasi-EventArt')
        jawaban = self.jaringan.head(permintaan)

        def selesai():
            self.hidup[alamat] = jawaban.error() == QNetworkReply.NetworkError.NoError
            jawaban.deleteLater()
            self.tampilkan()
        jawaban.finished.connect(selesai)

    def tampilkan(self):
        nyala = self.aktif.get(SERVER) in ('active', 'activating')
        if self.hidup[LOKAL]:
            self.baris_server.atur(HIJAU, 'Menyala' if nyala else 'Menyala, dijalankan dari terminal')
        elif nyala:
            self.baris_server.atur(KUNING, 'Sedang disiapkan…')
        else:
            self.baris_server.atur(MERAH, 'Mati')

        if self.hidup[SITUS] is None:
            self.baris_online.atur(ABU, 'Mengecek…')
        elif self.hidup[SITUS]:
            self.baris_online.atur(HIJAU, 'Bisa dibuka semua orang')
        elif self.aktif.get(ONLINE) in ('active', 'activating'):
            self.baris_online.atur(KUNING, 'Sedang menyambung, cek internetmu')
        else:
            self.baris_online.atur(MERAH, 'Tidak bisa dibuka')

        self.utama.setText('Matikan situs' if nyala else 'Nyalakan situs')
        for tombol in (self.utama, self.otomatis, self.cadangan):
            tombol.setEnabled(not self.sibuk)
        self.ulang.setEnabled(nyala and not self.sibuk)

    # ---------- Tindakan ----------

    def nyala_mati(self):
        if self.aktif.get(SERVER) not in ('active', 'activating'):
            return self.layanan('start')
        jawab = QMessageBox.question(self, 'Matikan situs',
                                     'Pengunjung tidak bisa membuka eventart.my.id sampai kamu menyalakannya lagi. Matikan?')
        if jawab == QMessageBox.StandardButton.Yes:
            self.layanan('stop')

    def layanan(self, perintah):
        self.sibuk = True
        if perintah in ('start', 'stop', 'restart'):
            self.hidup[SITUS] = None
        self.tampilkan()

        def selesai(kode, keluaran):
            self.sibuk = False
            if kode:
                QMessageBox.warning(self, 'Belum berhasil', keluaran or 'systemctl tidak bisa dijalankan.')
            self.cek()
            QTimer.singleShot(6000, self.cek_situs)   # beri waktu sambungannya siap
        self.jalankan('systemctl', ['--user', perintah, *LAYANAN], selesai)

    def cadangkan(self):
        self.sibuk = True
        self.cadangan.setText('Mencadangkan…')
        self.tampilkan()

        def selesai(kode, keluaran):
            self.sibuk = False
            self.cadangan.setText('Buat cadangan')
            self.tampilkan()
            if kode:
                return QMessageBox.warning(self, 'Cadangan gagal', keluaran[-600:] or 'npm tidak bisa dijalankan.')
            QMessageBox.information(self, 'Cadangan selesai',
                                    'Tersimpan di folder Backup-EventArt. Salin juga ke flashdisk, supaya aman kalau laptop rusak.')
        self.jalankan('npm', ['run', '-s', 'backup'], selesai)

    def lihat_catatan(self):
        def selesai(_, keluaran):
            dialog = QDialog(self)
            dialog.setAttribute(Qt.WidgetAttribute.WA_DeleteOnClose)
            dialog.setWindowTitle('Catatan EventArt')
            teks = QPlainTextEdit(keluaran or 'Belum ada catatan.')
            teks.setReadOnly(True)
            teks.setFont(QFontDatabase.systemFont(QFontDatabase.SystemFont.FixedFont))
            QVBoxLayout(dialog).addWidget(teks)
            dialog.resize(820, 460)
            dialog.show()
            teks.verticalScrollBar().setValue(teks.verticalScrollBar().maximum())
        self.jalankan('journalctl', ['--user', '-u', SERVER, '-u', ONLINE, '-n', '200', '--no-pager', '-o', 'short'], selesai)


if __name__ == '__main__':
    app = QApplication(sys.argv)
    app.setApplicationName('eventart')
    app.setApplicationDisplayName('EventArt')
    app.setDesktopFileName('eventart')
    app.setWindowIcon(QIcon.fromTheme('eventart', QIcon(str(FOLDER / 'public/assets/logo.svg'))))
    jendela = Jendela()
    jendela.show()
    sys.exit(app.exec())
