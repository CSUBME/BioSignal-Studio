function verify_studio(exportFile)
% Base MATLAB only. Optional input is an unmodified default ECG CSV export.
fs=512; n=1024; t=(0:n-1)'/fs;
x=3*sin(2*pi*16*t);
a=abs(fft(x))/n; a=a(1:n/2+1); a(2:end-1)=2*a(2:end-1);
[peak,k]=max(a);
assert((k-1)*fs/n==16 && abs(peak-3)<1e-12)
rng(42); e=randn(n,16);
e=e.*sqrt(mean(x.^2)./mean(e.^2)/10^0.8);
trials=x+e;
snrOf=@(ref,y) 10*log10(mean(ref.^2)/mean((ref-y).^2));
assert(abs(snrOf(x,trials(:,1))-8)<1e-10)
assert(snrOf(x,mean(trials,2))>18)
assert(mean(([1;3]-[2;2]).^2)==1)
if nargin>0
    d=readtable(exportFile);
    assert(height(d)==2500 && abs(d.time_s(2)-0.002)<1e-12)
    m=30; k=(-m:m)'; f=35/500;
    h=sin(2*pi*f*k)./(pi*k); h(m+1)=2*f;
    h=h.*(0.54+0.46*cos(pi*k/m)); h=h/sum(h);
    v=d.signal;
    y=conv([v(m+1:-1:2);v;v(end-1:-1:end-m)],h,'valid');
    err=max(abs(y-d.filtered));
    assert(err<1e-10 && abs(snrOf(d.reference,v)-8)<1e-9)
    fprintf('Browser export: max error %.4g, output SNR %.6f dB, RMSE %.8g mV\n',err,snrOf(d.reference,y),sqrt(mean((d.reference-y).^2)))
end
disp('Reference checks passed')
end
